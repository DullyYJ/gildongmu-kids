// s588: 긴급 호출 다시 울리기 · 위치가 안 오는 까닭 · 다시 보낸 대화가 두 번 들어가지 않기 · 의견 보내기 · 앱 쪽 약속(연결 · 권한 · 화내는 얼굴)
// 실행: node --no-warnings test/s588.test.mjs
import fs from 'fs';
import crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';

const file = new URL('../engine/kids-worker.js', import.meta.url).pathname;
let ok = 0, bad = 0;
const chk = (c, msg) => { if (c) { ok++; console.log('  ok  ', msg); } else { bad++; console.log('  FAIL', msg); } };
function mkD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, params) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...params); return { meta: { changes: Number(r.changes) } }; },
    first: async () => db.prepare(sql).get(...params) || null,
    all: async () => ({ results: db.prepare(sql).all(...params) }),
  });
  return { prepare: (sql) => stmt(sql, []), batch: async (arr) => { db.exec('BEGIN'); try { for (const s of arr) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return []; }, _db: db };
}
const DB = mkD1();
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { DB, FCM_SA: JSON.stringify({ client_email: 'x@y.iam', project_id: 'p1', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
const pushes = [];
globalThis.fetch = async (u, init) => {
  u = String(u);
  if (u.startsWith('https://oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'at', expires_in: 3000 }), { status: 200 });
  if (u.startsWith('https://fcm.googleapis.com/')) { const b = JSON.parse(init.body); pushes.push({ token: b.message.token, data: b.message.data }); return new Response('{}', { status: 200 }); }
  return new Response('', { status: 404 });
};
const mod = (await import(file)).default;
const MIN = 60000;
let NOW = Date.UTC(2026, 10, 3, 3, 0, 0);
Date.now = () => NOW;
let pend = [];
const ctx = { waitUntil: (p) => { pend.push(p); } };
const flush = async () => { while (pend.length) { const p = pend; pend = []; await Promise.all(p); } };
const CID = 'child000001', PID = 'parent00001', CS = 'c'.repeat(20), PS = 'p'.repeat(20);
const CTK = 'child-token-1234567890abcdef', PTK = 'parent-token-1234567890abcd';
const raw = async (method, path, who, body) => {
  const h = { 'content-type': 'application/json' };
  if (who === 'c') { h['x-id'] = CID; h['x-sec'] = CS; } else if (who === 'p') { h['x-id'] = PID; h['x-sec'] = PS; }
  const r = await mod.fetch(new Request('https://k.test' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env, ctx);
  await flush(); return r;
};
const req = async (...a) => (await raw(...a)).json();
const cron = async () => { await mod.scheduled({}, env, ctx); await flush(); };
const rows = (sql, ...a) => DB._db.prepare(sql).all(...a);
const got = (k, from) => pushes.slice(from).filter((p) => p.data.k === k && p.token === PTK);
const hub = async () => JSON.stringify((await req('GET', '/p/screen?v=hub&cid=' + CID, 'p')).screen);

await req('POST', '/reg', null, { id: CID, sec: CS, role: 'c' });
await req('POST', '/reg', null, { id: PID, sec: PS, role: 'p' });
const pr = await req('POST', '/c/pair', 'c', {});
await req('POST', '/p/join', 'p', { code: pr.code, nm: '쭈르' });
await req('POST', '/c/ft', 'c', { tk: CTK });
await req('POST', '/p/ft', 'p', { tk: PTK });

// ── 1. 긴급 호출: 아무도 확인하지 않으면 약 1분 · 3분 뒤에 한 번씩 더 ──
let a = pushes.length;
await req('POST', '/c/call', 'c', { k: 'sos' });
chk(got('sos', a).length === 1, '긴급 호출이 처음 한 번 간다(확인 전인 부모에게도)');
NOW += 30000; await cron();
chk(got('sos', a).length === 1, '30초 뒤에는 아직 다시 울리지 않는다');
NOW += 35000; await cron();
chk(got('sos', a).length === 2 && /아직 확인 전/.test(got('sos', a)[1].data.title) && /1분 전에/.test(got('sos', a)[1].data.body), '1분이 지나도 확인이 없으면 다시 울린다');
chk(got('sos', a)[1].data.pk === got('sos', a)[0].data.pk, '같은 호출의 같은 팝업이다(두 개로 늘지 않는다)');
await cron();
chk(got('sos', a).length === 2, '같은 때 크론이 또 돌아도 한 번뿐');
let st = await req('GET', '/c/state', 'c');
chk(/다시 알렸어요/.test(st.call.text) && /119/.test(st.call.text), '가족구성원 화면도 "아직 확인 전이라 다시 알렸어요" 로 바뀐다');
NOW += 60000; await cron();
chk(got('sos', a).length === 2, '2분에는 울리지 않는다');
NOW += 60000; await cron();
chk(got('sos', a).length === 3 && /3분 전에/.test(got('sos', a)[2].data.body), '3분이 지나면 한 번 더');
NOW += 5 * MIN; await cron();
chk(got('sos', a).length === 3 && got('sos', a).every((p) => !p.data.quiet), '9분까지는 더 보내지 않는다(모두 세 번)');
NOW += 2 * MIN; await cron(); NOW += MIN; await cron();
chk(got('sos', a).length === 4 && got('sos', a)[3].data.quiet === '1', 's589: 10분이 지나면 계속 울리던 소리를 멈추게 한다(알림은 남는다)');
chk(got('sos', a).every((p) => p.data.la === undefined && p.data.lo === undefined), '다시 울리는 알림에도 좌표는 없다');
NOW += 2 * MIN; a = pushes.length;
await req('POST', '/c/call', 'c', { k: 'sos' });
NOW += MIN; await cron();
chk(got('sos', a).length === 2, '다시 누른 긴급 호출은 처음부터 다시 센다');
const cid0 = rows("SELECT id FROM calls WHERE k='sos'")[0].id;
DB._db.prepare('INSERT OR REPLACE INTO gd(pid,v,t) VALUES(?,?,?)').run(PID, 99, NOW);          // 법정대리인 확인을 마친 부모만 확인을 누를 수 있다
await req('POST', '/p/act', 'p', { v: 'kx.ack', cid: CID, t: cid0 });
chk(rows('SELECT st FROM calls WHERE id=?', cid0)[0].st === 1, '부모가 확인을 눌렀다');
NOW += 3 * MIN; await cron();
chk(got('sos', a).length === 2, '확인하면 더는 울리지 않는다');
await req('POST', '/c/call', 'c', { k: 'sos', op: 'cancel' });
NOW += 10 * MIN; a = pushes.length;
await req('POST', '/c/call', 'c', { k: 'sos' });
await req('POST', '/c/call', 'c', { k: 'sos', op: 'cancel' });
NOW += 2 * MIN; await cron();
chk(got('sos', a).length === 1, '취소한 호출은 다시 울리지 않는다');
a = pushes.length;
await req('POST', '/c/call', 'c', { k: 'pick' }); NOW += 2 * MIN; await cron();
chk(got('pick', a).length === 1, '데리러 와줘는 되풀이하지 않는다');

// ── 2. 위치가 안 오는 까닭 ──
a = pushes.length;
await req('POST', '/c/perm', 'c', { s: 'no' });
chk(got('share', a).length === 1 && /위치 권한이 꺼져/.test(got('share', a)[0].data.body), '권한이 꺼지면 가족에게 까닭과 함께 알린다');
let h = await hub();
chk(/쭈르 폰의 위치 권한이 꺼져 있어요/.test(h) && !/위치를 요청했어요/.test(h), '위치를 받은 적이 없어도 가족 화면에 까닭이 보인다');
await req('POST', '/c/perm', 'c', { s: 'no' });
chk(got('share', a).length === 1, '같은 상태를 또 보내도 알림은 한 번');
await req('POST', '/c/perm', 'c', { s: '' });
await req('POST', '/c/loc', 'c', { la: 37.5, lo: 126.84, acc: 8 });
chk(!/꺼져 있어요/.test(await hub()), '권한을 켜면 까닭이 사라진다');
await req('POST', '/c/perm', 'c', { s: 'gps' });
chk(/위치 기능이 꺼져 있어요/.test(await hub()), '폰 위치 기능이 꺼진 것도 알려 준다');
NOW += 5 * MIN; await req('POST', '/c/loc', 'c', { la: 37.5, lo: 126.84, acc: 8 });
chk(!/꺼져 있어요/.test(await hub()), '상태를 못 바꿨어도 위치가 다시 오면 옛 까닭은 보이지 않는다');
a = pushes.length;
await req('POST', '/c/perm', 'c', { s: 'bg' });
chk(got('share', a).length === 0 && !/앱 사용 중에만/.test(await hub()), "'앱 사용 중에만'은 잘 오고 있을 때 가족을 놀라게 하지 않는다");
NOW += 60 * MIN;
chk(/앱 사용 중에만/.test(await hub()), '그 상태로 끊기면 까닭으로 보인다');
a = pushes.length; await cron();
chk(got('stale', a).length === 1 && /앱 사용 중에만/.test(got('stale', a)[0].data.body), '위치 끊김 알림에도 까닭이 붙는다');
await req('POST', '/c/loc', 'c', { la: 37.5, lo: 126.84, acc: 8 }); await cron();
await req('POST', '/c/perm', 'c', { s: 'no' });
a = pushes.length; NOW += 60 * MIN; await cron();
chk(got('stale', a).length === 0, '권한이 꺼진 것을 이미 알렸으면 끊김 알림을 또 보내지 않는다');
chk((await raw('POST', '/c/perm', 'c', { s: '<b>' })).status === 200 && rows('SELECT why FROM cst WHERE cid=?', CID)[0].why === '', '모르는 값은 받아 적지 않는다');

// ── 3. 다시 보낸 대화 ──
await req('POST', '/c/act', 'c', { v: 'chat.send', arg: '끝났어요', tab: 'chat' });
a = pushes.length; NOW += 40000;
const re = await req('POST', '/c/act', 'c', { v: 'chat.send', arg: '끝났어요', tab: 'chat', ra: 40000 });
chk(re.ok && rows("SELECT COUNT(*) n FROM chat WHERE x='끝났어요'")[0].n === 1 && got('chat', a).length === 0, '답만 못 받고 이미 들어온 글을 다시 보내면 또 넣지도 알리지도 않는다');
await req('POST', '/c/act', 'c', { v: 'chat.send', arg: '끝났어요', tab: 'chat' });
chk(rows("SELECT COUNT(*) n FROM chat WHERE x='끝났어요'")[0].n === 2, '새로 쓴 같은 글은 그대로 들어간다');
await req('POST', '/c/act', 'c', { v: 'chat.send', arg: '못 갔던 글', tab: 'chat', ra: 3 * MIN });
chk(rows("SELECT COUNT(*) n FROM chat WHERE x='못 갔던 글'")[0].n === 1 && got('chat', a).length === 2, '정말 못 갔던 글은 다시 보내면 들어가고 알림도 간다');

// ── 4. 의견 보내기 ──
chk((await req('POST', '/c/fb', 'c', { x: '  도착 알림이\n\n\n\n늦어요  ', av: '0.1 (130)<x>' })).ok, '의견을 받는다');
const f0 = rows('SELECT * FROM fb')[0];
chk(f0.x === '도착 알림이\n\n늦어요' && f0.av === '0.1130x' && !JSON.stringify(f0).includes(CID), '글과 앱 버전만 남고 기기 번호는 없다');
await req('POST', '/c/fb', 'c', { x: '도착 알림이\n\n늦어요', av: '1' });
chk(rows('SELECT COUNT(*) n FROM fb')[0].n === 1, '같은 의견을 또 누르면 하나만');
chk((await raw('POST', '/c/fb', 'c', { x: '   ' })).status === 400, '빈 의견은 받지 않는다');
for (let i = 0; i < 4; i++) await req('POST', '/c/fb', 'c', { x: '의견 ' + i });
const many = await raw('POST', '/c/fb', 'c', { x: '여섯 번째' });
chk(many.status === 429 && /내일/.test((await many.json()).err), '하루 다섯 번까지');
await req('POST', '/c/unlink', 'c', {});
chk(rows('SELECT COUNT(*) n FROM fb')[0].n === 5, '연결을 끊어도 의견은 남는다(누구 것인지 모른다)');
await req('POST', '/c/fb', 'c', { x: 'x'.repeat(5000) });
NOW += 86400000; await req('POST', '/c/fb', 'c', { x: 'x'.repeat(5000) });
chk(rows('SELECT MAX(LENGTH(x)) n FROM fb')[0].n === 1000, '긴 의견은 1000자까지');
NOW += 366 * 86400000; await cron();
chk(rows('SELECT COUNT(*) n FROM fb')[0].n === 0, '1년이 지나면 지운다');

// ── 5. 앱 쪽 약속 ──
const J = (f) => fs.readFileSync(new URL('../app/src/main/java/com/dullyyj/kids/' + f, import.meta.url), 'utf8');
const E = J('Engine.java'), C = J('Calls.java'), M = J('MainActivity.java'), K = fs.readFileSync(new URL('../app/kids-patch/KidsActs3.java.txt', import.meta.url), 'utf8');
chk(/v\.equals\("pair\.new"\) && \(mg == 4 \|\| \(linkOpen && linked <= 0\)\)/.test(E), '비밀번호 없이 연결하는 것은 가족이 하나도 없을 때뿐');
chk(/if \(linked <= 0\) body\.put\(linkCard\(\)\)/.test(E) && /callAct\("kid\.sos"\)/.test(E), '홈: 연결 카드 · 긴급 호출 단추');
chk(!/v\.equals\("loc\.denied"\)/.test(E) && !/act\("loc\.denied"/.test(M), '권한을 거절해도 위치 공유를 몰래 끄지 않는다(켜면 바로 이어진다)');
chk(/ACTION_APPLICATION_DETAILS_SETTINGS/.test(M) && /ACTION_LOCATION_SOURCE_SETTINGS/.test(M) && /askAlways\(\)/.test(M), '휴대폰 설정으로 가는 길 · 항상 허용 설명');
chk(/new Thread\(job, "kids-sos"\)/.test(E) && /SosRetry\.waitMs/.test(C) && /smsto:/.test(C), '긴급 호출: 따로 바로 보냄 · 다시 보내기 · 문자');
const ang = K.slice(K.indexOf('A_(S, "kangry"'));
chk((ang.match(/a\.cell = -1; a\.pose = amp < \.3 \? 5 : \(int\) \(T \* 7\) % 2 == 0 \? 3 : 5;/g) || []).length === 2 && !/a\.cell = amp/.test(ang), '화낼 때 웃는 얼굴이 섞이지 않는다');

console.log(`\n${ok} 통과, ${bad} 실패`); process.exit(bad ? 1 : 0);
