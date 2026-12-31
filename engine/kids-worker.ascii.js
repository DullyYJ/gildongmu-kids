// \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5d4\uc9c4 \u2014 Cloudflare Worker + D1 (\ubc14\uc778\ub529 \uc774\ub984: DB)
// \uae38\ub3d9\ubb34 \uc5d4\uc9c4(route-v2)\uacfc \ub530\ub85c \ub3cc\uc544\uac04\ub2e4. \uac00\uc871\uad6c\uc131\uc6d0 \uc571\u00b7\ubd80\ubaa8(\uae38\ub3d9\ubb34) \uc571\uc740 \ud654\uba74\uc744 \ubc1b\uc544 \uadf8\ub9ac\uae30\ub9cc \ud558\uace0, \uacc4\uc0b0\u00b7\uc800\uc7a5\u00b7\ud310\ub2e8\u00b7\ubb38\uad6c\ub294 \ubaa8\ub450 \uc5ec\uae30\uc11c \ud55c\ub2e4.
// \uc778\uc99d: \uc694\uccad \uba38\ub9ac\uae00 x-id / x-sec (\uae30\uae30\uac00 \ucc98\uc74c \uc815\ud55c \uc544\uc774\ub514\uc640 \ube44\ubc00. \uc11c\ubc84\uc5d0\ub294 SHA-256 \ub9cc \uc800\uc7a5).
// \uac00\uc871\uad6c\uc131\uc6d0 \uc571 = \uc5ed\ud560 c, \ubd80\ubaa8(\uae38\ub3d9\ubb34 \uc571) = \uc5ed\ud560 p.
// \ubbf8\uc158: k='c' \ub294 \ubd80\ubaa8\uac00 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc8fc\ub294 \ubbf8\uc158(\uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158), k='p' \ub294 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubd80\ubaa8\uc5d0\uac8c \uc8fc\ub294 \ubbf8\uc158(\ubd80\ubaa8\ub2d8 \ubbf8\uc158).
//   \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 s: 0 \ub300\uae30 -> 1 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud574\ub0c8\ub2e4\uace0 \uc54c\ub9bc(\ubd80\ubaa8 \ud655\uc778 \ub300\uae30) -> 2 \ubd80\ubaa8\uac00 \ud655\uc778(\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \uc9c0\uae09)
//   \ubd80\ubaa8\ub2d8 \ubbf8\uc158 s: 0 \ub300\uae30 -> 1 \ubd80\ubaa8\uac00 \ud574\ub0c8\ub2e4\uace0 \ud45c\uc2dc (\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \uc5c6\uc74c)
// \uc7a5\uc18c(places): \ubd80\ubaa8\uac00 \uc815\ud55c '\uadf8 \uc694\uc77c \u00b7 \uadf8 \uc2dc\uac01\uae4c\uc9c0 \uac00 \uc788\uc5b4\uc57c \ud558\ub294 \uacf3'. \uc2dc\uac01 30\ubd84 \uc804\uc5d0 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc54c\ub9bc(trip 'due') ->
//   \uac00\uc871\uad6c\uc131\uc6d0 [\ud655\uc778](\uadf8\ub0e5 \ub054 'seen') / [\ucd9c\ubc1c]('go') -> \ub0a8\uc740 \uac70\ub9ac \uc54c\uc57d -> \ub3c4\ucc29\uc810 100m \uc548\uc5d0\uc11c [\ub3c4\ucc29 \ud655\uc778] -> 'done' + 10 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8.
// \uc2e4\uc2dc\uac04: \ubaa8\ub4e0 \ubc14\ub01c\uc740 rev(cid) \ub97c \uc62c\ub9ac\uace0, \uc571\uc740 /c/wait \u00b7 /p/wait \ub85c '\ubc14\ub014 \ub54c\uae4c\uc9c0' \ubd99\ub4e4\uc5b4 \ub450\uc5c8\ub2e4\uac00 \uace7\ubc14\ub85c \uc0c8 \ud654\uba74\uc744 \ubc1b\ub294\ub2e4(0.6\ucd08 \uc548).
const SEEN_GAP = 6 * 3600000, GONE_MS = 30 * 86400000;
const DAY = 86400000, KST = 9 * 3600000, CHAT_KEEP = 7 * DAY, PAIR_TTL = 10 * 60000, MAX_PARENTS = 4, MAX_TXT = 300, MAX_CHAT = 300, MAX_QUEST = 100, MAX_PT = 5, MAX_PLACES = 12, MAX_CHEER = 20, CHEER_LEN = 40;
const LEAD = 30 * 60000, STAY = 120 * 60000, PROMPT_AFTER = 60 * 60000, ARR_M = 100, ARR_AUTO_M = 50, HERE_M = 150, LOC_FRESH = 90000, ARRIVE_PT = 10, WAIT_MS = 15000, WAIT_STEP = 600, HUB_SLICE = 5000;
const KEYS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WD = ['\uc6d4', '\ud654', '\uc218', '\ubaa9', '\uae08', '\ud1a0', '\uc77c'];

const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const bad = (m, s) => J({ ok: false, err: m }, s || 400);


// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \ud478\uc2dc(FCM HTTP v1) \u2014 \uc571\uc774 \uaebc\uc838 \uc788\uc5b4\ub3c4 \uc54c\ub9bc\uc774 \uac00\ub3c4\ub85d, \ubc14\ub010 \uc77c\uc744 \uae30\uae30 \ud1a0\ud070\uc73c\ub85c \ubcf4\ub0b8\ub2e4 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// \uc11c\ube44\uc2a4 \uacc4\uc815 \ud0a4(JSON \uc804\uccb4)\ub294 \uc6cc\ucee4 \ube44\ubc00\uac12 FCM_SA \uc5d0 \ub123\ub294\ub2e4. \uc5c6\uc73c\uba74 \ud478\uc2dc\ub9cc \uac74\ub108\ub6f0\uace0 \ub098\uba38\uc9c0\ub294 \uadf8\ub300\ub85c \ub3c8\ub2e4.
const MISS_AFTER = 5 * 60000;
let CTX = null, ENVG = null;                    // ENVG: \uc9c0\uae08 \uc694\uccad\uc758 \ubc14\uc778\ub529(\ud5c8\ube0c FAM \uc774 \uc788\uc73c\uba74 \uc2e4\uc2dc\uac04 \uae68\uc6b0\uae30\uc5d0 \uc4f4\ub2e4)
function later(p) { const q = Promise.resolve(p).catch(() => {}); try { if (CTX && CTX.waitUntil) CTX.waitUntil(q); } catch (e) { /* \uc774\ubbf8 \ub05d\ub09c \uc694\uccad\uc758 \ud578\ub4e4\uc774\uba74 \uadf8\ub0e5 \ub3cc\uc544\uac00\uac8c \ub454\ub2e4 */ } return q; }
const locBumpAt = new Map();
// s426: \uc544\ubb34\ub3c4 \uc548 \ubcf4\uace0 \u00b7 \uac00\ub9cc\ud788 \uc788\uace0 \u00b7 \ub4f1\ub85d \uc7a5\uc18c\uc640 \uba40\uace0 \u00b7 \uc57d\uc18d \uc2dc\uac04\ub300\uac00 \uc544\ub2c8\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \ubcf4\uace0 \uc8fc\uae30\ub97c 8\ubd84(\uc571 \ucabd)\uc73c\ub85c \ub298\ub824\ub3c4 \ub41c\ub2e4\uace0 \uc751\ub2f5\uc5d0 sl:1 \uc744 \uc2e4\uc5b4 \uc900\ub2e4. \uc548\uc804 \uc810\uac80(\uc704\uce58 \ub04a\uae40 20\ubd84)\ubcf4\ub2e4 \uc9e7\uac8c.
const SLOW_STILL_MS = 10 * 60000, SLOW_PLACE_M = 500, SLOW_LEAD_MS = 30 * 60000 + 10 * 60000;
const locHold = new Map();                      // \ud284 \uac83\uc73c\ub85c \ubcf4\uace0 \ubcf4\ub958\ud55c \uc704\uce58(cid \u2192 {la,lo,t}) \u2014 \uace7\ubc14\ub85c \uac19\uc740 \uacf3\uc5d0\uc11c \ub610 \uc624\uba74 \uc9c4\uc9dc\ub85c \ubcf8\ub2e4
// s443 (YJ: \uac00\ub9cc\ud788 \uc788\ub294\ub370 \uc704\uce58\uac00 \ud284\ub2e4 \u00b7 \uc9c0\ub3c4\uac00 \ud754\ub4e4\ub9b0\ub2e4): \u2460 \ubd80\uc815\ud655\ud55c \uc704\uce58 \uac70\ub974\uae30\uac00 '5\ubd84 \uc548'\uc5d0\ub9cc \uac78\ub838\ub294\ub370 \uac00\ub9cc\ud788 \uc788\uc744 \ub550 \ubcf4\uace0\uac00 5~8\ubd84 \uac04\uaca9\uc774\ub77c \ub298 \ube60\uc838\ub098\uac14\ub2e4 \u2192 12\ubd84\uc73c\ub85c(\uc21c\uac04\uc774\ub3d9 \uac70\ub974\uae30\ub294 5\ubd84 \uadf8\ub300\ub85c \u2014 \uace0\uc18d\uc5f4\ucc28\ucc98\ub7fc \ube68\ub9ac \uac00\ub294 \uc911\uc5d4 \uc5bc\uc9c0 \uc54a\uac8c).
//   \u2461 \uc81c\uc790\ub9ac \ud754\ub4e4\ub9bc: \uc624\ucc28\uac00 25m \ub118\ub294(\ud754\ub4e4\ub9ac\uae30 \uc26c\uc6b4) \uc704\uce58\uac00 \uc9c1\uc804\uc5d0 \ubcf4\uc5ec \uc900 \uc704\uce58\uc5d0\uc11c \uc624\ucc28(\u00d71.2, 80m \uc0c1\ud55c) \uc548\ucabd\uc5d0 \uc624\uba74 \uadf8 \uc704\uce58\ub85c \ubcf4\uc9c0 \uc54a\uace0 \uc9c1\uc804 \uc790\ub9ac\ub97c \uadf8\ub300\ub85c \uc4f4\ub2e4(\uc2dc\uac01 \u00b7 \ubc30\ud130\ub9ac \u00b7 \uac00\ub9cc\ud788 \uc788\uc74c \ud310\uc815\uc740 \uc0c8\ub85c \uc774\uc5b4\uc9c4\ub2e4). \uc624\ucc28 25m \uc774\ud558(\uac77\ub294 \uc18d\ub3c4 \ub530\ub77c\uac00\uae30)\ub294 \uac70\ub974\uc9c0 \uc54a\ub294\ub2e4.
const LOC_FRESH_MS = 5 * 60000, LOC_POOR_FRESH_MS = 12 * 60000, LOC_POOR_M = 100, LOC_JUMP_M = 1500, LOC_JUMP_MS = 60, LOC_CONFIRM_MS = 120000;
const LOC_STAY_K = 1.2, LOC_STAY_MAX_M = 80, LOC_STAY_ACC_M = 25;
// \ubd80\ubaa8\uac00 \ucc98\uc74c \uc5f4\uc5c8\ub294\ub370(\uc571\uc744 \uc0c8\ub85c \uae54\uc558\uac70\ub098 \ub9c9 \uc5f0\uacb0) \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\uac00 \uc5c6\uac70\ub098 \uc624\ub798\ub410\uc73c\uba74, \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 '\uc704\uce58 \ud55c \ubc88 \uc62c\ub824' \ud478\uc2dc\ub97c \ubcf4\ub0b8\ub2e4(s390).
// \uc571\uc774 \uaebc\uc838 \uc788\uc5b4\ub3c4 \ud478\uc2dc\ub85c \uae68\uc5b4\ub098 \uc704\uce58\ub97c \ud55c \ubc88 \uc62c\ub9b0\ub2e4 \u2014 \uc704\uce58 \uacf5\uc720\uac00 \ucf1c\uc838 \uc788\uace0 \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc774 \ub3d9\uc758\u00b7\uad8c\ud55c\uc744 \uc900 \uacbd\uc6b0\ub9cc. \uac19\uc740 \uac00\uc871\uad6c\uc131\uc6d0\uc740 3\ubd84\uc5d0 \ud55c \ubc88\ub9cc \ubb3b\ub294\ub2e4.
const locAskAt = new Map();
const LOC_ASK_GAP = 3 * 60000, LOC_STALE_MS = 30 * 60000;
async function askLoc(env, DB, cid, now) {
  if ((locAskAt.get(cid) || 0) > now - LOC_ASK_GAP) return false;
  const lr = await DB.prepare('SELECT t FROM loc WHERE cid=?').bind(cid).first();
  if (lr && now - lr.t < LOC_STALE_MS) return false;
  locAskAt.set(cid, now);
  later(notifyChild(env, DB, cid, { k: 'locreq', tag: 'locreq' }));
  return true;
}
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc2e4\uc2dc\uac04 \ubcf4\uae30(s393) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// \ubd80\ubaa8 \uc571\uc774 \uac00\uc871 \ud654\uba74(\ud5c8\ube0c)\uc5d0 \uae34 \ub300\uae30\ub97c \uac78\uc5b4 \ub450\ub294 \ub3d9\uc548\ub9cc '\ubcf4\ub294 \uc911'\uc774\ub2e4(WATCH_MS \uc548\uc5d0 \ub300\uae30\uac00 \uc774\uc5b4\uc838 \uc788\uc73c\uba74). \ubcf4\uae30 \uc2dc\uc791\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 'watch' \ud478\uc2dc\ub97c \ubcf4\ub0b4 \uc571\uc774 \uaebc\uc838 \uc788\uc5b4\ub3c4 \uc704\uce58\ub97c \ube68\ub9ac \uc62c\ub9ac\uac8c \ud558\uace0,
// \uadf8 \ub4a4\ub85c\ub294 \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58 \ubcf4\uace0(/c/loc)\uc758 \uc751\ub2f5\uc5d0 w(\uc8fc\uae30 \uc885\ub958)\ub97c \uc2e4\uc5b4 \ubcf4\ub0b8\ub2e4: 1 = \uc6c0\uc9c1\uc774\ub294 \uc911 2.5\ucd08 \u00b7 2 = 15\ubd84 \ub118\uac8c \uc774\uc5b4 \ubd04 10\ucd08 \u00b7 3 = \uac00\ub9cc\ud788 \uc788\uc74c 15\ucd08 \u00b7 \uc5c6\uc74c = \ubcf4\ub294 \uc0ac\ub78c \uc5c6\uc74c(\uc6d0\ub798 \uc8fc\uae30).
// \uba87 \ucd08\ub9c8\ub2e4 \ubcf4\ub0bc\uc9c0 \u00b7 \uc5b8\uc81c \uba48\ucd9c\uc9c0\ub294 \uc11c\ubc84(\uc5d4\uc9c4)\uac00 \uc815\ud558\uace0 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc740 \uadf8\ub300\ub85c \ub530\ub978\ub2e4.
const WATCH_MS = 40000, WATCH_FAST_MS = 15 * 60000, WATCH_PUSH_GAP = 20000, MOVE_REC_MS = 60000;
const watchPushAt = new Map();
/** \uc774 \uac00\uc871\uad6c\uc131\uc6d0\uc744 \uc9c0\uae08 \ubcf4\uace0 \uc788\ub294 \ubd80\ubaa8\uac00 \uc788\uc73c\uba74 {ws}(\uac00\uc7a5 \uba3c\uc800 \ubcf4\uae30 \uc2dc\uc791\ud55c \uc2dc\uac01), \uc5c6\uc73c\uba74 null */
async function watchOf(DB, cid, now) {
  const r = await DB.prepare('SELECT MIN(d.ws) ws FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? AND d.wt>?').bind(cid, now - WATCH_MS).first();
  return r && r.ws ? { ws: r.ws } : null;
}
/** s428: \ubd80\ubaa8\uac00 \ubcf4\ub294 \uc911\uc774\uac70\ub098, \uae34\uae09 \ud638\ucd9c(sos) \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918(pick)\uac00 \uc5f4\ub824 \uc788\uc73c\uba74(30\ubd84) \ucd18\ucd18\ud55c \ubcf4\uace0 \u2014 \ud55c \ubc88\uc758 \uc870\ud68c\ub85c \ub458 \ub2e4 \ubcf8\ub2e4. \uc5f4\ub9b0 \ud638\ucd9c\uc740 \ub290\ub9b0 \ubcf4\uace0(sl)\ub3c4 \ub9c9\ub294\ub2e4. */
const CALL_FAST_MS = 30 * 60000;
/** s429: \ucd08\uc778\uc885 \ubaa8\ub4dc\uc5d0\uc11c \uc571\uc774 \uc6b8\ub9bc\uc744 \uae30\ub2e4\ub9ac\ub294 \ucd5c\ub300 \uc2dc\uac04(\uc11c\ubc84\uac00 \uc54c\ub824 \uc900\ub2e4 \u2014 \uc571\uc740 \uc22b\uc790\ub97c \ubaa8\ub978\ub2e4). \ud5c8\ube0c \ud654\uba74\uc740 '\ubcf4\ub294 \uc911' \ud45c\uc2dc(WATCH_MS)\uac00 \ub04a\uae30\uc9c0 \uc54a\uac8c \uadf8 \uc808\ubc18. */
const WS_WAIT_MS = 45000, WS_HUB_WAIT_MS = WATCH_MS / 2;
async function watchOrCall(DB, cid, now) {
  const r = await DB.prepare("SELECT MIN(d.ws) ws, (SELECT 1 FROM calls WHERE cid=? AND k IN ('sos','pick') AND st IN (0,1) AND t>? LIMIT 1) cl FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? AND d.wt>?").bind(cid, now - CALL_FAST_MS, cid, now - WATCH_MS).first();
  if (r && r.ws) return { ws: r.ws };
  return r && r.cl ? { ws: now, call: 1 } : null;
}
/** \ubd80\ubaa8\uac00 \uac00\uc871 \ud654\uba74\uc744 \ubcf4\uace0 \uc788\ub2e4\uace0 \uc801\ub294\ub2e4. \uc0c8\ub85c \ubcf4\uae30 \uc2dc\uc791\ud588\uc73c\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 'watch' \ud478\uc2dc. */
async function watchTouch(env, DB, pid, cid, now) {
  const d = await DB.prepare('SELECT wt FROM devices WHERE id=?').bind(pid).first();
  if (!d) return false;
  if (d.wt > now - WATCH_MS) { if (now - d.wt >= 5000) await DB.prepare('UPDATE devices SET wt=? WHERE id=?').bind(now, pid).run(); return false; }
  await DB.prepare('UPDATE devices SET wt=?,ws=? WHERE id=?').bind(now, now, pid).run();
  if (now - (watchPushAt.get(cid) || 0) < WATCH_PUSH_GAP) return false;
  watchPushAt.set(cid, now);
  later(notifyChild(env, DB, cid, { k: 'watch', tag: 'watch' }));
  return true;
}
/** \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc5d0 \uc54c\ub824 \uc904 \uc8fc\uae30 \uc885\ub958(\uc704 \uc124\uba85). \ubcf4\ub294 \uc0ac\ub78c\uc774 \uc5c6\uc73c\uba74 0. */
function watchCode(w, mt, now) {
  if (!w) return 0;
  if (now - w.ws > WATCH_FAST_MS) return 2;
  return mt && now - mt < MOVE_REC_MS ? 1 : 3;
}
/** \ub450 \uc810 \uc0ac\uc774 \uac00\ub294 \ubc29\ud5a5(\ub3c4 \u00b7 \ubd81\ucabd 0 \u00b7 \uc2dc\uacc4 \ubc29\ud5a5) */
function bearing(a, b, c, d) {
  const r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r);
  return Math.round((Math.atan2(y, x) / r + 360) % 360) % 360;
}
const EV_KEEP = 3 * DAY, MAX_EV = 150;
// \uc774\ub3d9 \uc774\ub825(p-kids65): \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubcf4\ub0b8 \uc704\uce58\ub97c CRUMB_M(40m, \uc624\ucc28\uac00 \ub354 \ud06c\uba74 \uc624\ucc28) \ub118\uac8c \uc6c0\uc9c1\uc600\uc744 \ub54c\ub9c8\ub2e4 \ud55c \uc810\uc529 \uc313\uc544 3\uc77c \ubcf4\uad00\ud558\uace0, \ubd80\ubaa8 \uac00\uc871 \ud0ed \uc9c0\ub3c4\uc5d0 \uc9c0\ub09c TRAIL_MS \uc758 \uacbd\ub85c(line)\ub85c \uadf8\ub9b0\ub2e4.
// \ud65c\ub3d9 \uc904 'mv'(\uc774\ub3d9 \uc911 \u00b7 \ub3d9\ub124 \u00b7 \uac70\ub9ac)\ub294 \ub9c8\uc9c0\ub9c9 \uc904\uc744 \ub0a8\uae34 \uc790\ub9ac\uc5d0\uc11c MV_EV_M(200m) \ub118\uac8c, \uadf8\ub9ac\uace0 MV_EV_GAP(2.8\ubd84) \ub118\uac8c \uc9c0\ub0ac\uc744 \ub54c\ub9cc \ub0a8\uae34\ub2e4.
const TRAIL_KEEP = 3 * DAY, TRAIL_MS = 6 * 3600000, MAX_TRAIL = 1500, TRAIL_PTS = 400, CRUMB_M = 40, MV_EV_M = 200, MV_EV_GAP = 170000;
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc9c0\ub09c \uacbd\ub85c \ubcf4\uad00(s391 \u00b7 s453 \uac1c\uc815): \ud55c \uacf3\uc5d0 10\ubd84 \ub118\uac8c \uba38\ubb3c\uba74 \uadf8 \uc804\uae4c\uc9c0 \uc774\ub3d9\ud55c \uae38\uc744 \ud55c \uac74\uc73c\ub85c \ub2eb\uc544 7\uc77c \ub3d9\uc548 \ub454\ub2e4(s589: \uc804\uc5d0\ub294 10\uac1c\ubfd0\uc774\ub77c \uc774\ud2c0\uc774\uba74 \ubc00\ub824\ub0ac\ub2e4 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0\ub2f9 RT_KEEP \uac1c\uae4c\uc9c0) \u2014 \ub2eb\uc73c\uba74 \uc9c0\ub3c4\uc758 \uc2e4\uc2dc\uac04 \ud754\uc801 \uc904\uc740 \uc9c0\uc6b0\uace0 \uc0c8\ub85c \uadf8\ub9b0\ub2e4 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// \uc815\uc9c0 = \uc704\uce58\uac00 \uc774\uc5b4\uc11c \ub4e4\uc5b4\uc624\ub294 \ub3d9\uc548 \ubc18\uacbd RT_DWELL_M(50m) \uc548\uc5d0 RT_DWELL_MS(10\ubd84) \ub118\uac8c(s453, YJ: 10\ubd84 \uc774\uc0c1 \uc8fc\ubcc0 50m \uc548\uc774\uba74 \ud754\uc801\uc744 \uc9c0\uc6b0\uace0 \uc800\uc7a5). \ub0af\uc120 \uacf3 \uc54c\ub9bc(strangeStop)\uc740 \uc608\uc804 \uadf8\ub300\ub85c 30\ubd84(RT_ODD_MS) \ub118\uac8c \uba38\ubb3c \ub54c\ub9cc. \ubcf4\uace0\uac00 RT_GAP_MS(20\ubd84) \ub118\uac8c \ub04a\uae30\uba74 '\uc815\uc9c0'\ub85c \uce58\uc9c0 \uc54a\ub294\ub2e4(\uaebc\uc84c\ub358 \ud3f0\uc73c\ub85c \uac00\uc9dc \uacbd\ub85c\ub97c \ub9cc\ub4e4\uc9c0 \uc54a\uac8c).
// \uc774\ub3d9 \uac70\ub9ac\uac00 RT_MIN_M(150m) \ubbf8\ub9cc\uc774\uba74 \uc800\uc7a5\ud558\uc9c0 \uc54a\ub294\ub2e4(\uc9d1 \uc548 \u00b7 GPS \ud754\ub4e4\ub9bc\uc774 10\uce78\uc744 \ucc44\uc6b0\uc9c0 \uc54a\uac8c). \uc810\uc740 RT_PTS(300)\uac1c \uc774\ud558\ub85c \uac04\ucd94\ub824 \ub454\ub2e4(\ud654\uba74 \uc9c0\ub3c4\uac00 400\uc810\uae4c\uc9c0 \ubc1b\ub294\ub2e4).
const RT_KEEP = 60, RT_SPAN_M = 100, RT_MARKS = 6, RT_MIN_M = 150, RT_DWELL_M = 50, RT_DWELL_MS = 10 * 60000, RT_ODD_MS = 30 * 60000, RT_GAP_MS = 20 * 60000, RT_PTS = 300, RT_VIEW_MS = 10 * 60000;
// \uc9c0\ub09c \uacbd\ub85c\ub294 7\uc77c(RT_MAX_AGE)\uc774 \uc9c0\ub098\uba74 \uc9c0\uc6b4\ub2e4 \u00b7 \ub9ce\uc544\ub3c4 RT_KEEP \uac1c(\uac1c\uc778\uc815\ubcf4: \uc624\ub798 \uc313\uc544 \ub450\uc9c0 \uc54a\ub294\ub2e4 \u2014 DESIGN.md 9\uc7a5 11\ubc88). \uba38\ubb38 \uacf3\uc740 30\uc77c(STRANGE_KEEP) \u00b7 \ub3c4\ucc29/\ucd9c\ubc1c \uc54c\ub9bc \uc2dc\uac01\uc740 \ud558\ub8e8.
const RT_MAX_AGE = 7 * 24 * 3600000;
// s587 (YJ "\uc2e4\uc81c \ub2e4\ub2cc \uae38\ub85c\ub9cc \u00b7 \ucd9c\ubc1c\uc810\uacfc \ub3c4\ucc29\uc810\uc744 \ub300\uac01\uc120\uc73c\ub85c \uc787\uc9c0 \ub9c8\ub77c"): \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc6c0\uc9c1\uc774\ub294 \ub3d9\uc548 5\ucd08\ub9c8\ub2e4 \uc7a1\uc740 \uc810\uc744 1\ubd84\uce58\uc529 \ubaa8\uc544 \ubcf4\ub0b8\ub2e4(/c/loc \uc758 tr) \u2192 trk \ud45c\uc5d0 \ud55c \ubb36\uc74c = \ud55c \uc904\ub85c \ub454\ub2e4.
// \uc810 \ubaa8\uc591 [\uc704\ub3c4, \uacbd\ub3c4] \u00b7 \ubc14\ub85c \uc55e \uc810\uacfc \uc774\uc5b4\uc9c0\uc9c0 \uc54a\uc73c\uba74 [\uc704\ub3c4, \uacbd\ub3c4, 1]. \uc774\uc5b4\uc9c0\uc9c0 \uc54a\ub294 \uacf3\uc740 \uc9c0\ub3c4\uc5d0\uc11c \uc120\uc744 \uae0b\uc9c0 \uc54a\ub294\ub2e4. \uc61b \uc571\uc758 \ub4ec\uc131\ud55c \uc810(locs)\uc740 RT_JOIN_M(120m) \uc548\uc77c \ub54c\ub9cc \uc787\ub294\ub2e4.
// \u2500\u2500 routes:begin (\uc21c\uc218 \uacc4\uc0b0 \u2014 \uc2dc\ud5d8\uc774 \uc774 \uad6c\uac04\uc744 \ub5bc\uc5b4 \ub3cc\ub9b0\ub2e4) \u2500\u2500
const RT_JOIN_M = 120, RT_NEAR_M = 80, TRK_MAX = 400, TRK_OLD_MS = 24 * 3600000;
/** \uc815\uc9c0 \uc0c1\ud0dc \ud55c \uac78\uc74c. st = {dla,dlo,dt,cl,rte,rsa,rso,sn,en}(\uc5c6\uc73c\uba74 null) \u00b7 lastT = \ubc14\ub85c \uc55e \ubcf4\uace0 \uc2dc\uac01(0 \uc774\uba74 \uc5c6\uc74c) \u00b7 name = \uc9c0\uae08 \uc788\ub294 \uacf3 \uc774\ub984.
 *  \ub3cc\ub824\uc8fc\ub294 \uac12 {st, close} \u2014 close = {t1, from:[la,lo]|null, since, sn, en} \uc774\uba74 '\uc9c0\uae08\uae4c\uc9c0\uc758 \uae38'\uc744 \ud55c \uac74\uc73c\ub85c \ub2eb\uc73c\ub77c\ub294 \ub73b(\uc810\uc740 \ud638\ucd9c\ud55c \ucabd\uc774 since \uc774\ud6c4 \u00b7 t1 \uc774\uc804 \uae30\ub85d\uc5d0\uc11c \uc77d\ub294\ub2e4). */
function rtNext(st, la, lo, now, lastT, name, hav) {
  if (!st) return { st: { dla: la, dlo: lo, dt: now, cl: 0, od: 0, rte: 0, rsa: null, rso: null, sn: '', en: '' }, close: null };
  const n = Object.assign({}, st), d = hav(st.dla, st.dlo, la, lo);
  if (d <= RT_DWELL_M) {
    if (st.cl) {                                                                // \uc774\ubbf8 \ub2eb\uc740 \uc815\uc9c0 \u2014 \uac00\ub9cc\ud788 \uc788\ub294 \ub3d9\uc548\uc740 \uae38\uc744 \ub610 \ub2eb\uc9c0 \uc54a\ub294\ub2e4
      if (!st.od && !(lastT && now - lastT > RT_GAP_MS) && now - st.dt >= RT_ODD_MS) { n.od = 1; return { st: n, close: null, odd: { t1: st.dt, to: [st.dla, st.dlo] } }; }      // s453: 30\ubd84 \ub118\uac8c \uba38\ubb34\ub974\uba74 \ub0af\uc120 \uacf3 \uc54c\ub9bc \ud310\uc815(\uc608\uc804 30\ubd84 \uc815\uc9c0 \ub54c \ud558\ub358 \uc77c)
      return { st: n, close: null };
    }
    if (lastT && now - lastT > RT_GAP_MS) { n.dla = la; n.dlo = lo; n.dt = now; return { st: n, close: null }; }    // \ubcf4\uace0\uac00 \ub04a\uacbc\ub2e4 \u2192 \uc5ec\uae30\uc11c \uc0c8\ub85c \uc13c\ub2e4
    if (now - st.dt >= RT_DWELL_MS) {
      n.cl = 1; n.en = name || '';
      return { st: n, close: { t1: st.dt, from: st.rsa == null ? null : [st.rsa, st.rso], to: [st.dla, st.dlo], since: st.rte, sn: st.sn || '', en: name || '' } };
    }
    return { st: n, close: null };
  }
  if (st.cl) {                                                                  // \ub2eb\ud78c \uc815\uc9c0\uc5d0\uc11c \ubc97\uc5b4\ub0ac\ub2e4 = \ucd9c\ubc1c: \uc0c8 \uae38\uc740 \ubc14\ub85c \uc55e \ubcf4\uace0 \uc774\ud6c4\uc758 \uae30\ub85d\ubd80\ud130
    return { st: { dla: la, dlo: lo, dt: now, cl: 0, od: 0, rte: lastT || st.dt, rsa: st.dla, rso: st.dlo, sn: st.en || '', en: '' }, close: null };
  }
  n.dla = la; n.dlo = lo; n.dt = now;                                           // \uc6c0\uc9c1\uc774\ub294 \uc911 \u2014 \uae30\uc900\uc810\uc744 \ub530\ub77c \uc62e\uae34\ub2e4
  return { st: n, close: null };
}
/** \uc810\ub4e4\uc758 \uae38\uc774(m) */
function rtLen(pts, hav) { let m = 0; for (let i = 1; i < pts.length; i++) m += hav(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); return m; }
/** \uc810 \uac04\ucd94\ub9ac\uae30: \uc9c1\uc120\uc5d0\uc11c eps(m) \ub118\uac8c \ubc97\uc5b4\ub09c \uc810\ub9cc \ub0a8\uae30\ub294 Douglas-Peucker(\ud1a0\ub9c9\ub9c8\ub2e4 \ub530\ub85c), \uadf8\ub798\ub3c4 max \ubcf4\ub2e4 \ub9ce\uc73c\uba74 eps \ub97c \ud0a4\uc6cc \ub2e4\uc2dc(\ucc98\uc74c\uacfc \ub05d \u00b7 \ub04a\uae34 \uacf3\uc758 \uc591\ucabd \uc810\uc740 \ub298 \ub0a8\ub294\ub2e4) */
function rtThin(pts, max) {
  if (pts.length <= max) return pts.slice();
  const k = 111320, c = Math.cos((pts[0][0] * Math.PI) / 180);
  const xy = pts.map((q) => [q[1] * k * c, q[0] * k]);
  const run = (eps) => {
    const keep = new Uint8Array(pts.length), stack = [];
    for (let i = 1, s = 0; i <= pts.length; i++) if (i === pts.length || pts[i][2] || pts[i][3] - pts[i - 1][3] > 120000) { keep[s] = 1; keep[i - 1] = 1; stack.push([s, i - 1]); s = i; }
    while (stack.length) {
      const [a, b] = stack.pop();
      let bi = -1, bd = eps;
      const dx = xy[b][0] - xy[a][0], dy = xy[b][1] - xy[a][1], L2 = dx * dx + dy * dy;
      for (let i = a + 1; i < b; i++) {
        const x = xy[i][0] - xy[a][0], y = xy[i][1] - xy[a][1], u = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, (x * dx + y * dy) / L2)), dd = Math.hypot(x - u * dx, y - u * dy);      // \uc120\ubd84\uae4c\uc9c0\uc758 \uac70\ub9ac \u2014 \uac19\uc740 \uae38\ub85c \uac14\ub2e4 \ub3cc\uc544\uc628 \uae38\ub3c4 \ub0a8\ub294\ub2e4
        if (dd > bd) { bd = dd; bi = i; }
      }
      if (bi >= 0) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  };
  for (let eps = 4; eps < 60; eps *= 1.5) { const out = run(eps); if (out.length <= max) return out; }
  const all = run(40), n = all.length - max;                                    // \ub354 \ubb49\uac1c\uba74 \uae38 \ubaa8\uc591\uc744 \uc783\ub294\ub2e4 \u2014 \uc624\ub798\ub41c \uc55e\ucabd\uc744 \ubc84\ub9ac\uace0 \ub4a4\ucabd\uc744 \uc0b4\ub9b0\ub2e4
  const cut = all.slice(n); cut[0] = cut[0].length > 3 ? [cut[0][0], cut[0][1], 1, cut[0][3]] : [cut[0][0], cut[0][1], 1];
  return cut;
}
/** \ub04a\uae34 \uacf3(\uc14b\uc9f8 \uac12 1)\uc5d0\uc11c \ub098\ub208 \ud1a0\ub9c9\ub4e4 */
function rtSegs(pts) { const out = []; for (const q of pts) { if (!out.length || q[2]) out.push([]); out[out.length - 1].push([q[0], q[1]]); } return out; }
/** \uae30\ub85d(rows: {la,lo,g}) \u2192 \uc810\ub4e4. g 1 = \uc55e \uc810\uacfc \uc774\uc5b4\uc9d0 \u00b7 2 = \ub04a\uae40 \u00b7 \uc5c6\uc74c(\uc61b \uc571) = join m \uc548\uc77c \ub54c\ub9cc \uc774\uc5b4\uc9d0 */
function rtPts(rows, from, to, hav) {
  const pts = [];
  const push = (la, lo, g, lim, t) => {
    const l = pts[pts.length - 1], q = [+(+la).toFixed(5), +(+lo).toFixed(5)], d = l ? hav(l[0], l[1], q[0], q[1]) : 0;
    const brk = !!l && (g === 2 || (g !== 1 && d > lim));
    if (l && d < 5 && !brk) return;
    if (brk) q.push(1);
    if (t) { q[2] = brk ? 1 : 0; q[3] = t; }          // s589: \ub137\uc9f8 \uac12 = \uadf8 \uc790\ub9ac\ub97c \uc9c0\ub09c \uc2dc\uac01(\uc9c0\ub3c4\uc5d0 \uc2dc\uac01\uc744 \ucc0d\ub294\ub2e4)
    pts.push(q);
  };
  if (from) push(from[0], from[1], 0, RT_JOIN_M);
  rows.forEach((r, i) => push(r.la, r.lo, i === 0 && from && r.g !== 1 ? 0 : r.g, r.g ? RT_NEAR_M : RT_JOIN_M, r.t));
  if (to) push(to[0], to[1], 0, rows.length && rows[rows.length - 1].g ? RT_NEAR_M : RT_JOIN_M);
  return pts;
}
/** \ub2eb\uc744 \uae38\uc758 \uc810 \ubaa8\uc73c\uae30: \ucd9c\ubc1c \uc790\ub9ac + \uae30\ub85d\ub41c \uc810\ub4e4 + \uba48\ucd98 \uc790\ub9ac. RT_MIN_M(150m) \ubbf8\ub9cc\uc774\uba74 null(\uc800\uc7a5\ud558\uc9c0 \uc54a\ub294\ub2e4). */
function rtBuild(rows, c, hav) {
  const pts = rtPts(rows, c.from, c.to, hav);
  if (pts.length < 2) return null;
  const m = rtLen(pts, hav);
  if (m < RT_MIN_M || rtSpan(pts, hav) < RT_SPAN_M) return null;
  return { pts: rtThin(pts, RT_PTS), m: Math.round(m) };
}
/** s589: \ucc98\uc74c \uc790\ub9ac\uc5d0\uc11c \uac00\uc7a5 \uba40\ub9ac \uac04 \uac70\ub9ac(m) \u2014 \uc9d1 \uc548\uc5d0\uc11c \uc704\uce58\uac00 \ud280\uc5b4 \uc0dd\uae34 '\uba87 km \uc9dc\ub9ac \ub099\uc11c'\ub294 \uae38\uc774\ub294 \uae38\uc5b4\ub3c4 \uba40\ub9ac \uac00\uc9c0 \uc54a\ub294\ub2e4. \ud55c \uc810\ub9cc \ud284 \uac83\uc740 \uc138\uc9c0 \uc54a\uac8c \uc55e\ub4a4 \uc14b\uc758 \uac00\uc6b4\ub370 \uac12\uc73c\ub85c \ubcf8\ub2e4 */
function rtSpan(pts, hav) {
  const mid = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)), o = pts[0], d = pts.map((q) => hav(o[0], o[1], q[0], q[1]));
  if (d.length < 5) return Math.max(...d);
  let m = 0; for (let i = 1; i < d.length - 1; i++) m = Math.max(m, mid(d[i - 1], d[i], d[i + 1]));
  return m;
}
/** s589: \ub04a\uacbc\ub2e4 \ud55c\uaebc\ubc88\uc5d0 \uc628 \uae30\ub85d\uc744 '\uba38\ubb38 \uacf3'\uc5d0\uc11c \ub098\ub208\ub2e4(\uc628\ub77c\uc778\uc774\uc5c8\ub2e4\uba74 10\ubd84 \uc815\uc9c0\ub9c8\ub2e4 \ub530\ub85c \uc800\uc7a5\ub410\uc744 \uae38\ub4e4) */
function rtSplit(rows, hav) {
  const out = []; let cur = [], a = 0, stay = false;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], b = rows[a], p = rows[i - 1], gap = p ? r.t - p.t : 0;          // \uc624\ub798 \ube44\uc5c8\ub294\ub370 \uadf8 \uc0ac\uc774 \uac70\uc758 \ubabb \uac04 \uacf3(\uac77\uae30\ubcf4\ub2e4 \ud6e8\uc52c \ub290\ub9bc)\ub3c4 \uba38\ubb38 \uac83\uc774\ub2e4 \u2014 \uc9c0\ud558\ucca0\ucc98\ub7fc \uba40\ub9ac \uac04 \ube48 \uacf3\uc740 \uc544\ub2c8\ub2e4
    if (i && hav(b.la, b.lo, r.la, r.lo) > RT_DWELL_M && !(gap >= RT_DWELL_MS && hav(p.la, p.lo, r.la, r.lo) <= Math.max(RT_JOIN_M, gap / 4000))) { if (stay) { stay = false; cur = [p]; } a = i; }
    else if (i && r.t - (hav(b.la, b.lo, r.la, r.lo) > RT_DWELL_M ? p.t : b.t) >= RT_DWELL_MS) { if (!stay) { out.push(cur); stay = true; } a = i; cur = [r]; continue; }
    if (!stay) cur.push(r);
  }
  if (!stay && cur.length) out.push(cur);
  return out.filter((g) => g.length);
}
/** s589: \uc9c0\ub3c4\uc5d0 \ucc0d\uc744 \uc2dc\uac01 \u2014 \uae38\uc744 \uace0\ub974\uac8c \ub098\ub208 \uc815\uac01(5 \u00b7 10 \u00b7 15 \u00b7 30\ubd84 \u2026)\uc5d0 \uc788\ub358 \uc790\ub9ac. \ub04a\uae34 \uc0ac\uc774\ub294 \ucc0d\uc9c0 \uc54a\ub294\ub2e4 */
function rtMarks(pts, hav, max) {
  const ts = pts.filter((q) => q[3]); if (ts.length < 2) return [];
  const t0 = ts[0][3], t1 = ts[ts.length - 1][3], step = [5, 10, 15, 30, 60, 120, 240].map((x) => x * 60000).find((x) => (t1 - t0) / x <= max) || 480 * 60000, out = [];
  const far = (la, lo, q) => hav(la, lo, q[0], q[1]) >= 60;
  for (let t = Math.ceil(t0 / step) * step; t < t1 && out.length < max; t += step) {
    let i = 1; while (i < pts.length && !(pts[i][3] >= t)) i++;
    const a = pts[i - 1], b = pts[i]; if (!b || !a || !a[3] || b[2] || b[3] - a[3] > 30 * 60000) continue;
    const u = b[3] > a[3] ? (t - a[3]) / (b[3] - a[3]) : 0, la = +(a[0] + (b[0] - a[0]) * u).toFixed(5), lo = +(a[1] + (b[1] - a[1]) * u).toFixed(5);
    if (far(la, lo, pts[0]) && far(la, lo, pts[pts.length - 1]) && (!out.length || far(la, lo, [out[out.length - 1].la, out[out.length - 1].lo]))) out.push({ la, lo, t });
  }
  return out;
}
/** \uc800\uc7a5\ud560 \ubaa8\uc591: \uc2dc\uac01\uc740 t0 \ubd80\ud130\uc758 \ucd08 */
function rtPack(pts, t0) { return JSON.stringify({ d: 2, t: t0, p: pts.map((q) => (q[3] ? [q[0], q[1], q[2] ? 1 : 0, Math.round((q[3] - t0) / 1000)] : q[2] ? [q[0], q[1], 1] : [q[0], q[1]])) }); }
/** \uc800\uc7a5\ub41c \uae38 \uc77d\uae30 \u2014 \uc0c8 \ubaa8\uc591 {d:1,p:[\u2026]} \uc740 \ub04a\uae34 \uacf3\uc774 \uc801\ud600 \uc788\ub2e4. \uc61b \ubaa8\uc591(\uc810 \ubc30\uc5f4)\uc740 \ub4ec\uc131\ud55c \uc810\uc774\ub77c RT_JOIN_M \ub118\uac8c \ub5a8\uc5b4\uc9c4 \uacf3\uc744 \ub04a\ub294\ub2e4. */
function rtLoad(txt, hav) {
  let j = null; try { j = JSON.parse(txt); } catch (e) { return null; }
  if (j && Array.isArray(j.p)) return j.d === 2 ? j.p.map((q) => (q.length > 3 ? [q[0], q[1], q[2], j.t + q[3] * 1000] : q)) : j.p;
  return Array.isArray(j) ? rtPts(j.map((q) => ({ la: q[0], lo: q[1] })), null, null, hav) : null;
}
/** \uc9c0\ub3c4\uc5d0 \uc904 \uac83: \uc774\uc5b4\uc9c4 \uae38 \ud558\ub098\uba74 line. \ub04a\uae34 \uacf3\uc774 \uc788\uc73c\uba74 segs(\ud1a0\ub9c9\ub4e4 \u2014 \uc0c8 \uc571) + line(\uc61b \uc571\uc740 \ud55c \uc904\ubc16\uc5d0 \ubabb \uadf8\ub9ac\ubbc0\ub85c \ud1a0\ub9c9 \ud558\ub098\ub9cc: \uc9c0\ub09c \uacbd\ub85c\ub294 \uac00\uc7a5 \uae34 \uac83, \uc2e4\uc2dc\uac04\uc740 \ub9c8\uc9c0\ub9c9 \uac83). */
function lineOf(pts, longest) {
  const sg = rtSegs(pts), ln = sg.filter((q) => q.length >= 2);
  const one = longest ? ln.slice().sort((a, b) => b.length - a.length)[0] : ln[ln.length - 1];
  return { ...(one ? { line: one } : {}), ...(sg.length > 1 ? { segs: sg } : {}) };
}
/** \uc571\uc774 \ubcf4\ub0b8 \uae38(tr: [[\uc704\ub3c4,\uacbd\ub3c4,\uc2dc\uac01,\ub04a\uae40]\u2026])\uc744 \uac80\uc0ac\ud574 \uc800\uc7a5\ud560 \ubb36\uc74c\uc73c\ub85c. lastT \uc774\uc804 \uc810(\ub2e4\uc2dc \ubcf4\ub0b8 \uac83)\uc740 \ube80\ub2e4. tn = \ud3f0 \uc2dc\uacc4\uc758 \uc9c0\uae08(\ud3f0 \uc2dc\uacc4\uac00 \ud2c0\ub838\uc73c\uba74 \uadf8\ub9cc\ud07c \uc62e\uae34\ub2e4). */
function trkClean(tr, tn, now, lastT) {
  if (!Array.isArray(tr) || !tr.length) return null;
  const off = Number.isFinite(+tn) && +tn > 0 && Math.abs(now - +tn) > 30000 ? now - +tn : 0, out = [];
  let prev = lastT || 0, lost = false;
  for (const q of tr.slice(0, TRK_MAX)) {
    const la = Array.isArray(q) ? +q[0] : NaN, lo = Array.isArray(q) ? +q[1] : NaN, t = Array.isArray(q) ? Math.round(+q[2] + off) : NaN;
    if (!(la >= -90 && la <= 90 && lo >= -180 && lo <= 180) || (la === 0 && lo === 0) || !Number.isFinite(t) || t > now + 60000 || t < now - TRK_OLD_MS) { lost = true; continue; }
    if (t <= prev) continue;
    out.push([+la.toFixed(5), +lo.toFixed(5), t, q[3] || lost ? 1 : 0]); prev = t; lost = false;
  }
  if (!out.length) return null;
  const t0 = out[0][2];
  return { t0, t1: prev, pts: JSON.stringify(out.map((q) => [q[0], q[1], Math.round((q[2] - t0) / 1000), q[3]])) };
}
/** trk \ubb36\uc74c\ub4e4 \u2192 \uc810\ub4e4 {la,lo,t,g}(\uc2dc\uac01 \uc21c) */
function trkRows(rows) {
  const out = [];
  for (const r of rows) { let a; try { a = JSON.parse(r.pts); } catch (e) { continue; } for (const q of a) out.push({ la: q[0], lo: q[1], t: r.t0 + q[2] * 1000, g: q[3] ? 2 : 1 }); }
  let up = true; for (let i = 1; i < out.length && up; i++) up = out[i].t > out[i - 1].t;          // s589: \uac19\uc740 \uae30\ub85d\uc774 \uacb9\uccd0 \ub4e4\uc5b4\uc654\uc73c\uba74(\ub3d9\uc2dc\uc5d0 \ub450 \ubc88) \uc2dc\uac01\ub300\ub85c \ub193\uace0 \uacb9\uce5c \uac83\uc740 \ube80\ub2e4 \u2014 \uc548 \uadf8\ub7ec\uba74 \ub05d\uc5d0\uc11c \ucc98\uc74c\uc73c\ub85c \uac00\ub85c\uc9c0\ub974\ub294 \uc120\uc774 \uc0dd\uae34\ub2e4
  if (up) return out;
  out.sort((x, y) => x.t - y.t || x.g - y.g);
  return out.filter((q, i) => !i || q.t > out[i - 1].t);
}
// \u2500\u2500 routes:end \u2500\u2500
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc548\uc804 \uc54c\ub9bc(s392) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// \uc704\uce58 \ub04a\uae40: \ubcf4\uace0\uac00 STALE_MS(20\ubd84) \ub118\uac8c \uc5c6\uc73c\uba74 \ubd80\ubaa8\uc5d0\uac8c \ud55c \ubc88(\ubc24 23~06\uc2dc\uc640 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uacf5\uc720\ub97c \ub048 \ub3d9\uc548\uc740 \ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4) \u00b7 \ub2e4\uc2dc \ub4e4\uc5b4\uc624\uba74 \ub418\uc0b4\ub9b0\ub2e4. \ubc30\ud130\ub9ac 15% \uc774\ud558(\ucda9\uc804 \uc911 \uc544\ub2d8)\ub294 3\uc2dc\uac04\uc5d0 \ud55c \ubc88.
// \ub0af\uc120 \uacf3 \uc815\uc9c0: 30\ubd84 \ub118\uac8c \uba38\ubb38 \uacf3\uc774 \ub4f1\ub85d \uc7a5\uc18c 150m \ubc16\uc774\uace0 \ucd5c\uadfc 30\uc77c \uc548\uc5d0 \ub2e4\ub978 \ub0a0 2\ubc88 \ub118\uac8c \uba38\ubb38 \uc801\uc774 \uc5c6\uc73c\uba74 \uc54c\ub9b0\ub2e4(\ucc98\uc74c 3\uc77c\uc740 \ubc30\uc6b0\ub294 \uae30\uac04\uc774\ub77c \uc54c\ub9ac\uc9c0 \uc54a\ub294\ub2e4).
// \ub0a0\uc528: \uc544\uce68 7\uc2dc 30\ubd84 \uc774\ud6c4 \ud558\ub8e8 \ud55c \ubc88, \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc788\ub294 \uacf3\uc758 \ub0ae(7~20\uc2dc) \uc608\ubcf4\uc5d0 \ube44 \u00b7 \ub208 \u00b7 \ud3ed\uc5fc \u00b7 \ud55c\ud30c \u00b7 \ubbf8\uc138\uba3c\uc9c0\uac00 \uc788\uc73c\uba74 \ubd80\ubaa8\uc5d0\uac8c.
const STALE_MS = 20 * 60000, BATT_LOW = 15, BATT_GAP = 3 * 3600000, STRANGE_LEARN_MS = 3 * DAY, STRANGE_KEEP = 30 * DAY, MAX_STOPS = 200, STRANGE_M = 200, WX_AT = 7 * 60 + 30;
// \u2500\u2500 wx:begin (\uc21c\uc218 \uacc4\uc0b0 \u2014 \uc2dc\ud5d8\uc774 \uc774 \uad6c\uac04\uc744 \ub5bc\uc5b4 \ub3cc\ub9b0\ub2e4) \u2500\u2500
/** \ub0ae(7~20\uc2dc) \uc608\ubcf4\uc5d0\uc11c \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9b4 \uac83\uc744 \uace0\ub978\ub2e4. w = Open-Meteo forecast.hourly \u00b7 aq = air-quality.hourly. \ub3cc\ub824\uc8fc\ub294 \uac12: [{k, s}] (\uc54c\ub9b4 \uac83\uc774 \uc5c6\uc73c\uba74 \ube48 \ubc30\uc5f4) */
function wxDecide(w, aq) {
  const out = [];
  const hrs = (h) => { const r = []; if (!h || !h.time) return r; h.time.forEach((t, i) => { const hh = +String(t).slice(11, 13); if (hh >= 7 && hh <= 20) r.push(i); }); return r; };
  const num = (a, idx) => idx.map((i) => (a && typeof a[i] === 'number' ? a[i] : null)).filter((v) => v !== null);
  if (w && w.time) {
    const ix = hrs(w), pp = num(w.precipitation_probability, ix), pr = num(w.precipitation, ix), sn = num(w.snowfall, ix), ap = num(w.apparent_temperature, ix);
    const maxP = pp.length ? Math.max(...pp) : 0, sumR = pr.reduce((a, b) => a + b, 0), sumS = sn.reduce((a, b) => a + b, 0);
    if (sumS >= 0.5) out.push({ k: 'snow', s: '\ub208\uc774 \uc640\uc694' });
    else if (maxP >= 60 || sumR >= 1) out.push({ k: 'rain', s: '\ube44\uac00 \uc640\uc694 (\uac15\uc218\ud655\ub960 ' + Math.round(maxP) + '%) \u00b7 \uc6b0\uc0b0' });
    if (ap.length && Math.max(...ap) >= 33) out.push({ k: 'heat', s: '\uccb4\uac10 ' + Math.round(Math.max(...ap)) + '\u00b0C \ud3ed\uc5fc \u00b7 \ubb3c\uacfc \uadf8\ub298' });
    if (ap.length && Math.min(...ap) <= -10) out.push({ k: 'cold', s: '\uccb4\uac10 ' + Math.round(Math.min(...ap)) + '\u00b0C \ud55c\ud30c \u00b7 \ub530\ub73b\ud558\uac8c' });
  }
  if (aq && aq.time) {
    const ix = hrs(aq), p25 = num(aq.pm2_5, ix), p10 = num(aq.pm10, ix);
    const m25 = p25.length ? Math.max(...p25) : 0, m10 = p10.length ? Math.max(...p10) : 0;
    if (m25 >= 76 || m10 >= 151) out.push({ k: 'dust', s: '\ubbf8\uc138\uba3c\uc9c0 \ub9e4\uc6b0 \ub098\uc068 \u00b7 \ub9c8\uc2a4\ud06c' });
    else if (m25 >= 36 || m10 >= 81) out.push({ k: 'dust', s: '\ubbf8\uc138\uba3c\uc9c0 \ub098\uc068 \u00b7 \ub9c8\uc2a4\ud06c' });
  }
  return out;
}
// \u2500\u2500 wx:end \u2500\u2500
/** \ub0af\uc120 \uacf3 \uc815\uc9c0\uc778\uc9c0 \ubcf4\uace0 \ub9de\uc73c\uba74 \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9b0\ub2e4. \uc815\uc9c0\uac00 \ub2eb\ud790 \ub54c\ub9c8\ub2e4 \ubd80\ub978\ub2e4(\uae38 \uc800\uc7a5 \uc5ec\ubd80\uc640 \uc0c1\uad00\uc5c6\uc774). */
async function strangeStop(env, DB, cid, c, name, now) {
  const la = c.to[0], lo = c.to[1], day = kstParts(c.t1).ds;
  const pls = (await DB.prepare('SELECT la,lo FROM places WHERE cid=?').bind(cid).all()).results || [];
  const atPlace = pls.some((q) => hav(la, lo, q.la, q.lo) <= HERE_M);
  const first = (await DB.prepare('SELECT MIN(t) m FROM stops WHERE cid=?').bind(cid).first() || {}).m || 0;
  const dLa = STRANGE_M / 111320, dLo = STRANGE_M / (111320 * Math.max(0.2, Math.cos((la * Math.PI) / 180)));
  const kr = ((await DB.prepare('SELECT la,lo,d FROM stops WHERE cid=? AND t>?').bind(cid, now - STRANGE_KEEP).all()).results) || [];      // \uc88c\ud45c\ub294 \uc554\ud638\ud654\ub418\uc5b4 \uc788\uc5b4 SQL \ubc94\uc704 \ube44\uad50 \ub300\uc2e0 \ud480\uc5b4\uc11c \uac00\ub9b0\ub2e4
  const known = new Set(kr.filter((q) => q.la >= la - dLa && q.la <= la + dLa && q.lo >= lo - dLo && q.lo <= lo + dLo).map((q) => q.d)).size;
  await DB.batch([
    DB.prepare('INSERT INTO stops(cid,la,lo,t,d) VALUES(?,?,?,?,?)').bind(cid, la, lo, c.t1, day),
    DB.prepare('DELETE FROM stops WHERE cid=? AND (t<? OR id NOT IN (SELECT id FROM stops WHERE cid=? ORDER BY id DESC LIMIT ?))').bind(cid, now - STRANGE_KEEP, cid, MAX_STOPS),
  ]);
  if (atPlace || known >= 2 || !first || now - first < STRANGE_LEARN_MS) return false;
  const where = (name || '').trim() || '\uc54c \uc218 \uc5c6\ub294 \uacf3';
  await ev(DB, cid, 'odd', where, now);
  await bump(DB, cid);
  later(notifyParents(env, DB, cid, (nm) => ({ k: 'odd', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ud3c9\uc18c\uc640 \ub2e4\ub978 \uacf3(' + where + ')\uc5d0\uc11c 30\ubd84 \ub118\uac8c \uba38\ubb3c\ub7ec \uc788\uc5b4\uc694 \u00b7 ' + clock(c.t1) + '\ubd80\ud130', tag: 'odd' })));
  return true;
}
/** s587: [t0, t1] \ub3d9\uc548 \uc9c0\ub098\uac04 \uc810\ub4e4(\uc2dc\uac01 \uc21c) \u2014 \uc0c8 \uc571\uc758 \ucd18\ucd18\ud55c \uae38(trk) + \uc61b \uc571\uc758 \ub4ec\uc131\ud55c \uc810(locs) */
async function walkRows(DB, cid, t0, t1) {
  const [a, b] = await Promise.all([
    DB.prepare('SELECT la,lo,t FROM locs WHERE cid=? AND t>=? AND t<=? ORDER BY id ASC LIMIT 1500').bind(cid, t0, t1).all(),
    DB.prepare('SELECT t0,t1,pts FROM trk WHERE cid=? AND t1>=? AND t0<=? ORDER BY id ASC LIMIT 1500').bind(cid, t0, t1).all(),
  ]);
  const old = a.results || [], nw = trkRows(b.results || []).filter((r) => r.t >= t0 && r.t <= t1);
  return old.length && nw.length ? old.concat(nw).sort((x, y) => x.t - y.t) : nw.length ? nw : old;
}
/** \ubcf4\uace0\uac00 \uc62c \ub54c\ub9c8\ub2e4 \ubd80\ub978\ub2e4: \uc815\uc9c0 \ud310\uc815 \uc0c1\ud0dc\ub97c \ud55c \uac78\uc74c \uc62e\uae30\uace0, 30\ubd84 \uc815\uc9c0\uac00 \ud655\uc778\ub418\uba74 \uc9c0\uae08\uae4c\uc9c0\uc758 \uae38\uc744 \ud55c \uac74\uc73c\ub85c \uc800\uc7a5\ud55c\ub2e4. \uc800\uc7a5\ud588\uc73c\uba74 true. */
/** s589: \uae30\ub85d \u2192 \uc9c0\ub09c \uacbd\ub85c \uc800\uc7a5(\uba38\ubb38 \uacf3\uc5d0\uc11c \ub098\ub220 \uc5ec\ub7ec \uac1c\uc77c \uc218 \uc788\ub2e4). \ud558\ub098\ub77c\ub3c4 \uc800\uc7a5\ud588\uc73c\uba74 true */
async function rtSave(DB, cid, rows, c, now) {
  const gs = rtSplit(rows, hav), st = [];
  if (!gs.length) gs.push([]);
  for (let i = 0; i < gs.length; i++) {
    const g = gs[i], first = i === 0, last = i === gs.length - 1, a = g[0], z = g[g.length - 1];
    const b = rtBuild(g, { from: first ? c.from : null, to: last ? c.to : null }, hav);
    if (!b) continue;
    const t0 = a ? a.t : c.t1, t1 = last || !z ? c.t1 : z.t;
    const sn = first && c.sn ? c.sn : a ? await nearPlaceName(DB, cid, a.la, a.lo) : '', en = last && c.en ? c.en : z ? await nearPlaceName(DB, cid, z.la, z.lo) : '';
    st.push(DB.prepare('INSERT INTO routes(cid,t0,t1,m,sn,en,pts) VALUES(?,?,?,?,?,?,?)').bind(cid, t0, t1, b.m, String(sn || '').slice(0, 20), String(en || '').slice(0, 20), rtPack(b.pts, t0)));
  }
  if (!st.length) return false;
  st.push(DB.prepare('DELETE FROM routes WHERE cid=? AND id NOT IN (SELECT id FROM routes WHERE cid=? ORDER BY id DESC LIMIT ?)').bind(cid, cid, RT_KEEP), DB.prepare('DELETE FROM routes WHERE cid=? AND t1<?').bind(cid, now - RT_MAX_AGE));
  await DB.batch(st);
  return true;
}
async function routeStep(env, DB, cid, la, lo, now, lastT, name, hold) {
  const row = await DB.prepare('SELECT dla,dlo,dt,cl,od,rte,rsa,rso,sn,en,rtu FROM rtst WHERE cid=?').bind(cid).first();
  const r = rtNext(row || null, la, lo, now, lastT, name, hav);
  let saved = false;
  if (r.close && hold) return false;                                             // s589: \ub04a\uacbc\ub358 \ub3d9\uc548\uc758 \uae38\uc774 \uc544\uc9c1 \uc624\ub294 \uc911 \u2014 \ub2e4 \uc628 \ub2e4\uc74c \ubcf4\uace0\uc5d0\uc11c \ub2eb\ub294\ub2e4(\ubc18\ucabd\ub9cc \uc800\uc7a5\ub418\uc9c0 \uc54a\uac8c)
  if (r.close) {
    const c = r.close;
    saved = await rtSave(DB, cid, await walkRows(DB, cid, (c.since || 0) + 1, c.t1), c, now);
    await DB.prepare('UPDATE rtst SET rtu=? WHERE cid=?').bind(c.t1, cid).run();
  }
  const o = r.st;
  if (!row || row.dla !== o.dla || row.dlo !== o.dlo || row.dt !== o.dt || row.cl !== o.cl || (row.od || 0) !== (o.od || 0) || row.rte !== o.rte || row.rsa !== o.rsa || row.rso !== o.rso || row.sn !== o.sn || row.en !== o.en)
    await DB.prepare('INSERT INTO rtst(cid,dla,dlo,dt,cl,od,rte,rsa,rso,sn,en) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(cid) DO UPDATE SET dla=excluded.dla,dlo=excluded.dlo,dt=excluded.dt,cl=excluded.cl,od=excluded.od,rte=excluded.rte,rsa=excluded.rsa,rso=excluded.rso,sn=excluded.sn,en=excluded.en')
      .bind(cid, o.dla, o.dlo, o.dt, o.cl, o.od || 0, o.rte, o.rsa == null ? null : o.rsa, o.rso == null ? null : o.rso, o.sn || '', o.en || '').run();
  if (r.odd) { try { await strangeStop(env, DB, cid, r.odd, name, now); } catch (e) { /* \uc54c\ub9bc\uc774 \uae38 \uc800\uc7a5\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ } }      // s453: \ub0af\uc120 \uacf3 \ud310\uc815\uc740 30\ubd84 \ub118\uac8c \uba38\ubb38 \ub54c(\uae38\uc740 10\ubd84\uc5d0 \uc774\ubbf8 \uc800\uc7a5). \uc0c1\ud0dc(od=1)\ub97c \uba3c\uc800 \uc800\uc7a5\ud55c \ub4a4\uc5d0 \uc54c\ub9b0\ub2e4 \u2014 \uc800\uc7a5\uc774 \uc2e4\ud328\ud558\uba74 \uc54c\ub9ac\uc9c0 \uc54a\uace0 \ub2e4\uc74c \ubcf4\uace0\uc5d0\uc11c \ub2e4\uc2dc \ud310\uc815\ud55c\ub2e4(\uc54c\ub9bc \ubc18\ubcf5 \ubc29\uc9c0)
  return saved;
}
const EVK = new Set(['feed', 'clean', 'drop', 'dress', 'psleep', 'pstudy', 'pplay']);       // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc54c\ub824 \uc8fc\ub294 \ud65c\ub3d9 \u2014 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc9c1\uc811 \ud55c \uc77c\ub9cc(\uce5c\uad6c\ub4e4 \uc2a4\uc2a4\ub85c\uc758 \ub180\uae30\u00b7\uacf5\ubd80\u00b7\uc7a0\u00b7\uc751\uac00\ub294 \uae30\ub85d\ud558\uc9c0 \uc54a\ub294\ub2e4)
const EV_HIDE = "('play','study','sleep','poop')";                   // \uc61b \uc571\uc774 \ub0a8\uae34 \uce5c\uad6c\ub4e4 \ud589\ub3d9 \uc904\uc740 \ubcf4\uc774\uc9c0 \uc54a\uac8c \uac70\ub978\ub2e4
/** '\ubb50\ud558\ub2c8?' \ud65c\ub3d9 \ud55c \uc904\uc744 \ub0a8\uae34\ub2e4(k \uc885\ub958 \u00b7 x \uc7a5\uc18c/\ub3d9\ub124/\uce5c\uad6c \uc774\ub984). \ubd80\ubaa8 \ud654\uba74\uc774 \ubc14\ub85c \ubc14\ub00c\ub3c4\ub85d \uc54c\ub9b0\ub2e4 */
async function ev(DB, cid, k, x, now) {
  try { await DB.prepare('INSERT INTO evs(cid,k,x,t) VALUES(?,?,?,?)').bind(cid, k, String(x).slice(0, 40), now).run(); await bump(DB, cid); } catch (e) { /* \uae30\ub85d \uc2e4\ud328\ub294 \ubcf8 \uc77c\uc5d0 \uc601\ud5a5 \uc5c6\ub2e4 */ }
}
async function pnOf(DB, pid) { return ((await DB.prepare("SELECT pnm FROM links WHERE pid=? AND pnm<>'' LIMIT 1").bind(pid).first()) || {}).pnm || ''; }
const b64u = (buf) => { let r = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) r += String.fromCharCode(a[i]); return btoa(r).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64s = (x) => b64u(new TextEncoder().encode(x));
function saOf(env) {
  try { const j = JSON.parse(env.FCM_SA || ''); return j && j.client_email && j.private_key && j.project_id ? j : null; } catch (e) { return null; }
}
const gTok = new Map();          // \ubc94\uc704(scope)\ubcc4 \uc811\uadfc \ud1a0\ud070 \uce90\uc2dc \u2014 \ud478\uc2dc(FCM)\uc640 \uacb0\uc81c \ud655\uc778(Play)\uc774 \uac19\uc740 \ucf54\ub4dc\ub97c \uc4f4\ub2e4 (s431)
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
async function gAccess(sa, scope) {
  const now = Date.now();
  const hit = gTok.get(scope + sa.client_email);
  if (hit && hit.exp > now + 60000) return hit.t;
  const h = b64s(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), iat = Math.floor(now / 1000);
  const c = b64s(JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
  const pem = sa.private_key.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (ch) => ch.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + c));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + h + '.' + c + '.' + b64u(sig) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('google auth ' + r.status);
  gTok.set(scope + sa.client_email, { t: j.access_token, exp: now + (j.expires_in || 3000) * 1000 });
  return j.access_token;
}
const fcmAccess = (sa) => gAccess(sa, FCM_SCOPE);
/** rows: [{id, ft, data}] \u2014 \ub370\uc774\ud130 \uba54\uc2dc\uc9c0(\ub192\uc740 \uc6b0\uc120\uc21c\uc704)\ub97c \ud55c \uae30\uae30\uc529 \ubcf4\ub0b8\ub2e4. \uc8fd\uc740 \ud1a0\ud070\uc740 \uc9c0\uc6b4\ub2e4. */
async function pushRows(env, DB, rows) {
  const sa = saOf(env);
  if (!sa || !rows.length) return 0;
  const at = await fcmAccess(sa);
  let ok = 0;
  await inChunks(rows, 100, async (r) => {
    const data = {};
    for (const k of Object.keys(r.data)) data[k] = String(r.data[k]).slice(0, 400);
    const res = await fetch('https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send', {
      method: 'POST', headers: { authorization: 'Bearer ' + at, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token: r.ft, data, android: { priority: 'HIGH', ttl: '3600s' } } }),
    });
    if (res.ok) ok++;
    else if (res.status === 404 || res.status === 400) { const t = await res.text().catch(() => ''); if (/UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND/.test(t)) await DB.prepare("UPDATE devices SET ft='' WHERE id=? AND ft=?").bind(r.id, r.ft).run(); }
  });
  return ok;
}
async function notifyChild(env, DB, cid, data) {
  const d = await DB.prepare("SELECT id,ft FROM devices WHERE id=? AND ft<>''").bind(cid).first();
  if (d) await pushRows(env, DB, [{ id: d.id, ft: d.ft, data: Object.assign({ cid }, data) }]);
}
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \u00b7 \uc704\uce58 \uc81c\uacf5 \uae30\ub85d(s394) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const GD_VER = 1, LBS_KEEP = 200 * 86400000;      // 6\uac1c\uc6d4(\uc57d 183\uc77c)\ubcf4\ub2e4 \uae38\uac8c
async function gdOk(DB, pid) { const r = await DB.prepare('SELECT v FROM gd WHERE pid=?').bind(pid).first(); return !!r && r.v >= GD_VER; }
// s469: \ucde8\ub4dd\uacbd\ub85c(\uc704\uce58\uc815\ubcf4\uc0ac\uc5c5\uc790) \u2014 \uc704\uce58\ub97c \uce21\uc815\ud55c \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30\uac00 \uc54c\ub9b0\ub2e4(\ud5e4\ub354 x-plat \ub610\ub294 /reg \uc758 pl): ios -> 'a'(\uc560\ud50c Core Location) \u00b7 android -> 'g'(\uad6c\uae00 Fused Location Provider).
// \uc54c\ub9ac\uc9c0 \uc54a\uac70\ub098 \ubaa8\ub974\ub294 \uac12\uc774\uba74 'g' (\uc9c0\uae08\uae4c\uc9c0 \uc11c\ube44\uc2a4\ud55c \uc571\uc740 \uc548\ub4dc\ub85c\uc774\ub4dc\ubfd0). \uae30\uae30\ubcc4 \uac12\uc740 devices.pl \uc5d0 \ub450\uace0, \ucde8\uae09\ub300\uc7a5(lbs.src)\uc740 \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30\uc758 \uac12\uc744 \ub530\ub978\ub2e4.
const platOf = (v) => { v = String(v == null ? '' : v).trim().toLowerCase(); return v === 'ios' || v === 'apple' || v === 'a' ? 'a' : v === 'android' || v === 'google' || v === 'g' ? 'g' : ''; };
const platSeen = new Map();
async function platNote(DB, id, pl) {          // \uae30\uae30\uac00 \uc54c\ub9b0 \uac12\uc774 \ubc14\ub010 \ub54c\ub9cc \uc4f4\ub2e4(\uac19\uc740 \uac12\uc774\uba74 \ud45c\ub97c \uac74\ub4dc\ub9ac\uc9c0 \uc54a\ub294\ub2e4)
  if (!pl || platSeen.get(id) === pl) return;
  if (platSeen.size >= 20000) platSeen.clear();
  await DB.prepare('UPDATE devices SET pl=? WHERE id=? AND pl<>?').bind(pl, id, pl).run();
  platSeen.set(id, pl);
}
const LBS_SRC = "COALESCE((SELECT pl FROM devices WHERE id=?),'g')";

// s469: \uc544\uc774\ud3f0 \uc2dc\ud5d8 \ud654\uba74 \u2014 iOS \uc571\uc774 \ub098\uc624\uae30 \uc804\uc5d0, \uc544\uc774\ud3f0 \uc0ac\ud30c\ub9ac(Apple Core Location \uc774 \uc704\uce58\ub97c \uce21\uc815)\ub85c \uac00\uc871\uad6c\uc131\uc6d0 \ucabd \ud750\ub984(\uae30\uae30 \ub4f1\ub85d \u00b7 \uc5f0\uacb0 \ud0a4 \u00b7 \uc704\uce58 \ubcf4\uace0)\uc744 \uc11c\ubc84\uc5d0 \uadf8\ub300\ub85c \ud0dc\uc6cc \ubcf4\ub294 \uacf5\uac1c \ucabd.
// \uc11c\ubc84\ub294 \uc774 \uae30\uae30\ub97c x-plat: ios \ub85c \ubc1b\uc544 \ucde8\uae09\ub300\uc7a5 \ucde8\ub4dd\uacbd\ub85c\ub97c a(\uc560\ud50c)\ub85c \uae30\ub85d\ud55c\ub2e4. DB \ub97c \uac74\ub4dc\ub9ac\uc9c0 \uc54a\ub294 \uc815\uc801 \ucabd\uc774\ub2e4(\uc8fc\uc758: \uc544\ub798 \uae00\uc5d0\ub294 \uc5ed\uc2ac\ub798\uc2dc \u00b7 \uc5ed\ub530\uc634\ud45c \u00b7 \ub2ec\ub7ec \uc911\uad04\ud638\ub97c \uc4f0\uc9c0 \uc54a\ub294\ub2e4 \u2014 \ud15c\ud50c\ub9bf \uae00\uc774\ub2e4).
const IOS_TEST_PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \u00b7 iPhone \uc2dc\ud5d8</title>
<style>body{font-family:-apple-system,"Noto Sans KR",sans-serif;background:#f3f6fb;margin:0;color:#16202e;line-height:1.6}main{max-width:480px;margin:0 auto;padding:22px 18px 60px}h1{font-size:20px;margin:0 0 10px}p,li,label{font-size:14px}
.n{background:#fff3cd;border-radius:10px;padding:10px 12px;font-size:13px}.k{font-size:28px;font-weight:700;letter-spacing:2px;text-align:center;margin:16px 0;color:#1d8fe6}
button{display:block;width:100%;border:0;border-radius:12px;padding:15px;margin:10px 0;font-size:16px;font-weight:700;background:#1d8fe6;color:#fff}button.s{background:#e3e9f2;color:#16202e}button:disabled{opacity:.45}
pre{background:#101820;color:#cde;border-radius:10px;padding:10px;font-size:12px;white-space:pre-wrap;word-break:break-all;min-height:90px}label{display:block;margin:12px 0}</style></head><body><main>
<h1>\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \u00b7 iPhone \uc2dc\ud5d8 \ud654\uba74</h1>
<p class="n">iOS \uc571\uc774 \ub098\uc624\uae30 \uc804\uc5d0, \uc544\uc774\ud3f0\uc73c\ub85c \uc11c\ubc84 \uae30\ub85d\uc744 \uc2dc\ud5d8\ud574 \ubcf4\ub294 \uc784\uc2dc \ud654\uba74\uc774\uc5d0\uc694. \uc704\uce58\ub294 \uc544\uc774\ud3f0(Apple \uc704\uce58 \uc11c\ube44\uc2a4)\uc774 \uce21\uc815\ud574 \uc11c\ubc84\ub85c \ubcf4\ub0b4\uace0, \uc11c\ubc84\ub294 \uc774 \uae30\uae30\ub97c <b>iOS(\ucde8\ub4dd\uacbd\ub85c: \uc560\ud50c)</b>\ub85c \uae30\ub85d\ud569\ub2c8\ub2e4. \uc2dc\ud5d8\uc774 \ub05d\ub098\uba74 \ub9e8 \uc544\ub798 [\uc5f0\uacb0 \ub04a\uae30]\ub97c \ub20c\ub7ec \uc704\uce58\ub97c \uc9c0\uc6cc \uc8fc\uc138\uc694.</p>
<label><input type="checkbox" id="ag"> \uc2dc\ud5d8\uc790 \ubcf8\uc778\uc740 \uc774 \uc2dc\ud5d8\uc5d0\uc11c \ub0b4 \uc704\uce58\uac00 \uc5f0\uacb0\ud55c \ubd80\ubaa8(\uae38\ub3d9\ubb34 \uc571)\uc5d0\uac8c \uc81c\uacf5\ub418\ub294 \uac83\uc5d0 \ub3d9\uc758\ud569\ub2c8\ub2e4.</label>
<button id="go" disabled>1. \uc2dc\uc791\ud558\uae30 (\uae30\uae30 \ub4f1\ub85d \u00b7 \uc5f0\uacb0 \ud0a4 \ub9cc\ub4e4\uae30)</button>
<div class="k" id="code">-----&nbsp;-----</div>
<p id="how">\uc5f0\uacb0 \ud0a4\uac00 \ub098\uc624\uba74 \ubd80\ubaa8 \ud3f0\uc758 \uae38\ub3d9\ubb34 \uc571\uc5d0\uc11c \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0(\uac00\uc871\uad6c\uc131\uc6d0 \ud0a4 \uc785\ub825)\uc5d0 \ub123\uc5b4 \uc8fc\uc138\uc694. \ud0a4\ub294 10\ubd84 \ub3d9\uc548 \uc4f8 \uc218 \uc788\uc5b4\uc694.</p>
<button id="loc" disabled>2. \uc704\uce58 \ubcf4\ub0b4\uae30 \ucf1c\uae30</button>
<button id="out" class="s" disabled>\uc5f0\uacb0 \ub04a\uae30 \u00b7 \uc704\uce58 \uc9c0\uc6b0\uae30</button>
<p>\uc704\uce58\ub97c \ubcf4\ub0b4\ub294 \ub3d9\uc548\uc740 \uc774 \ud654\uba74\uc744 \ucf20 \ucc44\ub85c \ub450\uc138\uc694(\uc0ac\ud30c\ub9ac\uac00 \ub4a4\ub85c \uac00\uba74 \uba48\ucda5\ub2c8\ub2e4).</p>
<pre id="log">\ub300\uae30 \uc911</pre>
<script>
(function () {
  var B = location.origin, KEY = 'gmIosTest', st = {}, wid = null, tmr = null, lastSend = 0, lastPos = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function rnd(n) { var a = new Uint8Array(n), c = 'abcdefghijkmnpqrstuvwxyz23456789', s = '', i; crypto.getRandomValues(a); for (i = 0; i < n; i++) s += c.charAt(a[i] % c.length); return s; }
  function $(i) { return document.getElementById(i); }
  function log(t) { var d = new Date(), z = function (x) { return (x < 10 ? '0' : '') + x; }; $('log').textContent = z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()) + ' ' + t + String.fromCharCode(10) + ($('log').textContent === '\ub300\uae30 \uc911' ? '' : $('log').textContent.split(String.fromCharCode(10)).slice(0, 12).join(String.fromCharCode(10))); }
  function api(m, p, b) { return fetch(B + p, { method: m, headers: { 'content-type': 'application/json', 'x-id': st.id || '', 'x-sec': st.sec || '', 'x-plat': 'ios' }, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json(); }); }
  $('ag').onchange = function () { $('go').disabled = !$('ag').checked; };
  $('go').onclick = function () {
    $('go').disabled = true;
    if (!st.id) { st.id = 'ios' + rnd(18); st.sec = rnd(32); save(); }
    fetch(B + '/reg', { method: 'POST', headers: { 'content-type': 'application/json', 'x-plat': 'ios' }, body: JSON.stringify({ id: st.id, sec: st.sec, role: 'c', pl: 'ios' }) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.err || 'reg');
      log('\uc11c\ubc84\uc5d0 iOS(\uc560\ud50c) \uae30\uae30\ub85c \ub4f1\ub85d\ub410\uc5b4\uc694');
      return api('POST', '/c/consent', { v: 1 });
    }).then(function () { return api('POST', '/c/pair', {}); }).then(function (j) {
      if (!j.ok) throw new Error(j.err || 'pair');
      $('code').textContent = j.code; $('loc').disabled = false; $('out').disabled = false; log('\uc5f0\uacb0 \ud0a4 ' + j.code + ' (10\ubd84)');
    }).catch(function (e) { log('\uc2e4\ud328: ' + e.message); $('go').disabled = false; });
  };
  function send(c) {
    var t = Date.now(); lastPos = c;
    if (t - lastSend < 5000) return; lastSend = t;
    api('POST', '/c/loc', { la: c.latitude, lo: c.longitude, acc: Math.round(c.accuracy || 0) }).then(function (j) {
      log(j.ok ? '\uc704\uce58 \ubcf4\ub0c4 \u00b7 \uc815\ud655\ub3c4 ' + Math.round(c.accuracy || 0) + 'm \u00b7 \uc5f0\uacb0 ' + (j.linked || 0) + '\uacf3' + (j.same ? ' (\uac19\uc740 \uc790\ub9ac)' : '') : '\uac70\uc808\ub428: ' + (j.err || '')); }).catch(function (e) { log('\uc804\uc1a1 \uc2e4\ud328: ' + e.message); });
  }
  $('loc').onclick = function () {
    if (wid !== null) { navigator.geolocation.clearWatch(wid); wid = null; clearInterval(tmr); $('loc').textContent = '2. \uc704\uce58 \ubcf4\ub0b4\uae30 \ucf1c\uae30'; log('\uc704\uce58 \ubcf4\ub0b4\uae30\ub97c \uaed0\uc5b4\uc694'); return; }
    if (!navigator.geolocation) { log('\uc774 \ube0c\ub77c\uc6b0\uc800\ub294 \uc704\uce58\ub97c \uc9c0\uc6d0\ud558\uc9c0 \uc54a\uc544\uc694'); return; }
    wid = navigator.geolocation.watchPosition(function (p) { send(p.coords); }, function (e) { log('\uc704\uce58\ub97c \ubabb \ubc1b\uc558\uc5b4\uc694: ' + e.message); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    tmr = setInterval(function () { if (lastPos) { lastSend = 0; send(lastPos); } }, 15000);
    $('loc').textContent = '\uc704\uce58 \ubcf4\ub0b4\uae30 \ub044\uae30'; log('\uc704\uce58 \ubcf4\ub0b4\uae30\ub97c \ucf30\uc5b4\uc694');
  };
  $('out').onclick = function () { api('POST', '/c/unlink', {}).then(function (j) { log(j.ok ? '\uc5f0\uacb0\uc744 \ub04a\uace0 \uc11c\ubc84 \uc704\uce58\ub97c \uc9c0\uc6e0\uc5b4\uc694' : '\uc2e4\ud328'); }).catch(function (e) { log('\uc2e4\ud328: ' + e.message); }); };
  if (st.id) log('\uc774 \uc544\uc774\ud3f0\uc740 \uc774\ubbf8 \uc2dc\ud5d8 \uae30\uae30\ub85c \ub4f1\ub85d\ub3fc \uc788\uc5b4\uc694(' + st.id.slice(0, 6) + '\u2026). \ub3d9\uc758 \ud6c4 [1]\uc744 \ub2e4\uc2dc \ub204\ub974\uba74 \uc0c8 \uc5f0\uacb0 \ud0a4\uac00 \ub098\uc640\uc694.');
})();
</script></main></body></html>`;
/** \uc774\uc6a9 \u00b7 \uc81c\uacf5 \uc0ac\uc2e4 \ud55c \uc904(\uac19\uc740 \ubd80\ubaa8 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0 \u00b7 \uc885\ub958\ub294 gapMs \uc548\uc5d0\ub294 \ud55c \ubc88\ub9cc) */
async function lbsLog(DB, cid, pid, k, now, gapMs) {
  await DB.prepare('INSERT INTO lbs(t,cid,pid,k,src) SELECT ?,?,?,?,' + LBS_SRC + ' WHERE NOT EXISTS (SELECT 1 FROM lbs WHERE cid=? AND pid=? AND k=? AND t>?)').bind(now, cid, pid, k, cid, cid, pid, k, now - (gapMs || 0)).run();
}
const LEGAL_BASE = 'https://gildongmu-kids.phg0643.workers.dev';          // \uc571\uc774 \uc4f0\ub294 \uc8fc\uc18c\uc640 \uac19\ub2e4(\uc571 \uc548 \ub9c1\ud06c\uc6a9)
function gdScreen(nm) {
  return scr('kidgd', [], [
    tx('\uc704\uce58 \ubcf4\uae30 \uc804 \ud655\uc778', { size: 16, bold: true, pad: [16, 24, 16, 6] }),
    tx(nm + '\uc758 \uc704\uce58\ub97c \ubcf4\uae30 \uc804\uc5d0 \uc544\ub798\ub97c \ud655\uc778\ud574 \uc8fc\uc138\uc694.', { size: 12.5, color: 'sub', pad: [16, 0, 16, 8] }),
    panel([tx('\u2022 \ub9cc 14\uc138 \ubbf8\ub9cc\uc774\uba74, \uc800\ub294 \uc774 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ubc95\uc815\ub300\ub9ac\uc778(\uce5c\uad8c\uc790 \u00b7 \ud6c4\uacac\uc778)\uc774\uc5d0\uc694', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uac00\uc871\uad6c\uc131\uc6d0\uc740 \ub9cc 13\uc138 \uc774\uc0c1\uc774\uc5d0\uc694', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc704\uce58\ub97c \ud655\uc778\ud55c\ub2e4\ub294 \uac83\uc744 \uc54c\ub9ac\uace0, \uac00\uc871\uad6c\uc131\uc6d0\ub3c4 \ub3d9\uc758\ud588\uc5b4\uc694 (\ud328\ubc00\ub9ac\uc571\uc5d0\uc11c \ub3d9\uc758\ud574\uc57c \uc704\uce58\uac00 \uc640\uc694)', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc548\uc804\uc744 \uc9c0\ud0a4\ub294 \ub370\uc5d0\ub9cc \uc4f0\uace0, \ub2e4\ub978 \uc0ac\ub78c\uc758 \uc704\uce58\ub97c \ubab0\ub798 \ud655\uc778\ud558\ub294 \ub370 \uc4f0\uc9c0 \uc54a\uc544\uc694', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uc0ac\uc2e4\uacfc \ub2e4\ub974\uba74 \uc774\uc6a9\uc774 \uc81c\ud55c\ub420 \uc218 \uc788\uace0 \ubc95\uc801 \ucc45\uc784\uc740 \uc81c\uac8c \uc788\uc5b4\uc694', { size: 13, pad: [0, 4, 0, 4] })], { pad: [12, 4, 12, 0], ip: [14, 10, 14, 10] }),
    tx('\uc774 \ud655\uc778\uc744 \ud55c \uc2dc\uac01\uc774 \uae30\ub85d\ub3fc\uc694. \uc790\uc138\ud55c \ub0b4\uc6a9\uc740 \uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68\uacfc \uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00\uc5d0 \uc788\uc5b4\uc694.', { size: 11, color: 'sub', pad: [16, 10, 16, 6] }),
    { t: 'row', gap: 8, pad: [12, 0, 12, 0], kids: [btn('\ucc98\ub9ac\ubc29\uce68 \ubcf4\uae30', { a: 'open', url: LEGAL_BASE + '/legal/privacy' }, { h: 34, size: 12, bold: false }), btn('\uc774\uc6a9\uc57d\uad00 \ubcf4\uae30', { a: 'open', url: LEGAL_BASE + '/legal/terms' }, { h: 34, size: 12, bold: false })] },          // s430
    { t: 'row', gap: 8, pad: [12, 12, 12, 16], kids: [btn('\ubaa8\ub450 \ud655\uc778\ud588\uc5b4\uc694', call('kg.ok'), gold)] },
  ], { dlg: dlg() });          // s415: \uac00\uc871 \ud654\uba74 \uc704 \uac00\uc6b4\ub370 \ud31d\uc5c5(\uc571\uc774 '\uac00\uc871 \ud654\uba74'\uc774 \uc544\ub2c8\ub77c \ud31d\uc5c5\uc73c\ub85c \ub744\uc6b4\ub2e4)
}
// ===== s431: \uc9c0\ud45c(\uac1c\uc778\uc815\ubcf4 \uc5c6\uc74c) =====
// \ud558\ub8e8 \u00b7 \ud56d\ubaa9\ubcc4 '\ud69f\uc218'\ub9cc \uc13c\ub2e4(\ub204\uac00 \ud588\ub294\uc9c0\ub294 \ub0a8\uae30\uc9c0 \uc54a\ub294\ub2e4). \ub4dc\ubb38 \uc77c(\uac00\uc785 \u00b7 \uc5f0\uacb0 \u00b7 \ub3d9\uc758 \u00b7 \ud638\ucd9c \u00b7 \uad6c\ub3c5)\uc5d0\ub9cc \ud55c \uc904\uc744 \ub354\ud558\uace0, \uc704\uce58 \ubcf4\uace0 \uac19\uc740 \uc7a6\uc740 \uae38\uc5d0\ub294 \uc544\ubb34\uac83\ub3c4 \ub354\ud558\uc9c0 \uc54a\ub294\ub2e4 \u2014 \uc18d\ub3c4 \uadf8\ub300\ub85c.
// \ud558\ub8e8 \ud65c\ub3d9 \uc218 \u00b7 \uc804\uccb4 \uc218\ub294 \ud06c\ub860\uc774 30\ubd84\uc5d0 \ud55c \ubc88 \ud45c\ub97c \uc138\uc5b4 \uadf8\ub0a0 \uc904\uc5d0 '\ub36e\uc5b4\uc4f4\ub2e4'(snap).
const mxDay = (t) => Math.floor((t + KST) / DAY);
async function mxAdd(DB, k, now) {
  try { await DB.prepare('INSERT INTO mx(d,k,n) VALUES(?,?,1) ON CONFLICT(d,k) DO UPDATE SET n=n+1').bind(mxDay(now), k).run(); } catch (e) { /* \uc9c0\ud45c \uc2e4\ud328\ub294 \ubcf8 \uc77c\uc5d0 \uc601\ud5a5 \uc5c6\ub2e4 */ }
}
async function mxSnap(DB, now) {
  const last = await DB.prepare("SELECT v FROM meta WHERE k='mxsnap'").first();
  if (last && now - (+last.v || 0) < 30 * 60000) return;
  await DB.prepare("INSERT INTO meta(k,v) VALUES('mxsnap',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(now)).run();
  const d0 = dayStart(now), d = mxDay(now);
  const r = await DB.prepare("SELECT (SELECT COUNT(*) FROM devices WHERE role='p') tp, (SELECT COUNT(*) FROM devices WHERE role='c') tc, (SELECT COUNT(DISTINCT cid) FROM links) fam, (SELECT COUNT(*) FROM loc WHERE t>=?1) ac, (SELECT COUNT(*) FROM devices WHERE role='p' AND wt>=?1) ap, (SELECT COUNT(*) FROM subs WHERE exp>?2) sb").bind(d0, now).first();
  if (!r) return;
  await DB.batch(Object.entries({ tot_p: r.tp, tot_c: r.tc, tot_fam: r.fam, act_c: r.ac, act_p: r.ap, tot_sub: r.sb }).map(([k, n]) => DB.prepare('INSERT INTO mx(d,k,n) VALUES(?,?,?) ON CONFLICT(d,k) DO UPDATE SET n=excluded.n').bind(d, k, n | 0)));
}
/** \uad00\ub9ac\uc790 \uc77d\uae30: \ud5e4\ub354 x-admin-key \uac00 \uc6cc\ucee4 \ube44\ubc00\uac12 ADMIN_KEY \uc640 \uac19\uc744 \ub54c\ub9cc(\uc5c6\uc73c\uba74 \uc774 \uae38 \uc790\uccb4\uac00 \uc5c6\ub2e4). \ucd5c\uadfc days \uc77c\uc758 \ub0a0\uc9dc\ubcc4 \ud56d\ubaa9 \ud69f\uc218 */
async function mxRead(DB, days) {
  const n = Math.max(1, Math.min(120, days | 0 || 30)), d = mxDay(Date.now());
  const rows = (await DB.prepare('SELECT d,k,n FROM mx WHERE d>? ORDER BY d DESC, k').bind(d - n).all()).results || [];
  const out = {};
  for (const r of rows) { const day = new Date(r.d * DAY - KST + KST).toISOString().slice(0, 10); (out[day] = out[day] || {})[r.k] = r.n; }
  return out;
}
// ===== s431: \uad6c\ub3c5(\uae30\ubcf8 \uaebc\uc9d0) =====
// \uc6cc\ucee4 \ubcc0\uc218 BILLING_MODE: off(\uae30\ubcf8 \u00b7 \ubaa8\ub450 \ubb34\ub8cc \u2014 \uc9c0\uae08\uacfc \ub611\uac19\ub2e4) | on(\uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58 \ubcf4\uae30\ub9cc \uad6c\ub3c5\uc790\uc5d0\uac8c). BILLING_FREE_UNTIL: \uc774 \uc2dc\uac01(ms)\uae4c\uc9c0\ub294 \ubaa8\ub450 \ubb34\ub8cc(\ucd9c\uc2dc \uc9c1\ud6c4 \uccb4\ud5d8 \uae30\uac04).
// \uacb0\uc81c\uac00 \ub418\ub294\uc9c0\ub294 \uad6c\uae00\uc774 \uc815\ud55c\ub2e4 \u2014 \uc571\uc740 \uacb0\uc81c \ucc3d\ub9cc \ub744\uc6b0\uace0, \uc601\uc218\uc99d(\uad6c\ub9e4 \ud1a0\ud070)\uc744 \uc11c\ubc84\uac00 \uad6c\uae00\uc5d0 \uc9c1\uc811 \ubb3c\uc5b4 \ud655\uc778\ud55c\ub2e4. \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \uc54c\ub9bc\uacfc \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc740 \uad6c\ub3c5\uacfc \uc0c1\uad00\uc5c6\uc774 \ub298 \ubb34\ub8cc.
const SUB_PRODUCT = 'gildongmu_gps', SUB_RECHECK_MS = 10 * 60000, SUB_GAP_MS = 3000;
const SUB_LIVE = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];          // \ucde8\uc18c\ud574\ub3c4 \ub0b8 \uae30\uac04 \ub05d\uae4c\uc9c0\ub294 \uc4f4\ub2e4
const GP_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
let BILL = { on: false, until: 0, env: null };
const subLast = new Map();
function billInit(env) { BILL = { on: String(env.BILLING_MODE || '') === 'on', until: +env.BILLING_FREE_UNTIL || 0, env }; }
const billGated = (now) => BILL.on && now >= BILL.until;
function gpSa(env) { try { const j = JSON.parse(env.GP_SA || ''); return j && j.client_email && j.private_key ? j : null; } catch (e) { return null; } }
/** \uc774 \ubd80\ubaa8\uac00 \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubd10\ub3c4 \ub418\ub098 \u2014 \uaebc\uc838 \uc788\uc73c\uba74 \ub298 \uc608. \ucf1c\uc838 \uc788\uc73c\uba74 \ub05d\ub098\ub294 \uc2dc\uac01\uc774 \ub0a8\uc740 \uad6c\ub3c5\uc774 \uc788\uc5b4\uc57c \ud558\uace0, \uc9c0\ub0ac\uc73c\uba74 \uac00\ub054(10\ubd84\uc5d0 \ud55c \ubc88) \uad6c\uae00\uc5d0 \ub2e4\uc2dc \ubb3b\ub294\ub2e4(\uac31\uc2e0 \ud655\uc778). */
async function subOk(DB, pid, now) {
  if (!billGated(now)) return true;
  const r = await DB.prepare('SELECT tk,exp,vt FROM subs WHERE pid=?').bind(pid).first();
  if (!r) return false;
  if (r.exp > now) return true;
  if (now - r.vt < SUB_RECHECK_MS) return false;
  const v = await subVerify(BILL.env, DB, pid, r.tk, now).catch(() => null);
  return !!v && v.exp > now;
}
const locOk = async (DB, pid, now) => (await gdOk(DB, pid)) && (await subOk(DB, pid, now));
/** \uad6c\uae00 Play \uc5d0 \uad6c\ub9e4 \ud1a0\ud070\uc744 \ubb3b\ub294\ub2e4 \u2192 {exp, st} \ub610\ub294 null(\ud655\uc778 \ubabb \ud568). \ub9de\ub294 \uad6c\ub3c5\uc774\uba74 \uc774 \uae30\uae30\uc5d0 \uc800\uc7a5\ud558\uace0, \uc544\uc9c1 '\ud655\uc778(acknowledge)' \uc804\uc774\uba74 \uc11c\ubc84\uac00 \ud655\uc778\ud55c\ub2e4(3\uc77c \uc548\uc5d0 \uc548 \ud558\uba74 \uad6c\uae00\uc774 \ud658\ubd88\ud55c\ub2e4). */
async function subVerify(env, DB, pid, tk, now) {
  const sa = gpSa(env), pkg = String(env.GP_PKG || '');
  if (!sa || !pkg || typeof tk !== 'string' || tk.length < 10 || tk.length > 600) return null;
  const at = await gAccess(sa, GP_SCOPE);
  const base = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + encodeURIComponent(pkg);
  const r = await fetch(base + '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(tk), { headers: { authorization: 'Bearer ' + at } });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  const li = j && Array.isArray(j.lineItems) ? j.lineItems.find((x) => x && x.productId === SUB_PRODUCT) : null;
  if (!li) return null;
  const st = String(j.subscriptionState || ''), live = SUB_LIVE.includes(st);
  const exp = live ? Date.parse(li.expiryTime) || 0 : 0;
  await DB.prepare('INSERT INTO subs(pid,tk,st,exp,vt,t) VALUES(?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET tk=excluded.tk,st=excluded.st,exp=excluded.exp,vt=excluded.vt').bind(pid, tk, st.replace('SUBSCRIPTION_STATE_', '').slice(0, 24), exp, now, now).run();
  if (live && j.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING')
    await fetch(base + '/purchases/subscriptions/' + SUB_PRODUCT + '/tokens/' + encodeURIComponent(tk) + ':acknowledge', { method: 'POST', headers: { authorization: 'Bearer ' + at, 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
  return { exp, st };
}
/** \uad6c\ub3c5 \uc804 \ud654\uba74 \u2014 \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58 \uc790\ub9ac\uc5d0 \ub098\uc628\ub2e4. \uac12\uc740 \uc5ec\uae30(\uc5d4\uc9c4)\uc5d0\uc11c \uc815\ud558\uace0, \uc571\uc740 'sub.buy' \ub97c \ub204\ub974\uba74 \uacb0\uc81c \ucc3d\ub9cc \ub744\uc6b4\ub2e4(id = \uc0c1\ud488 \u00b7 t = \uc694\uae08\uc81c). */
function payScreen(nm) {
  return scr('kidpay', [], [
    tx('\uc2e4\uc2dc\uac04 \uc704\uce58 \ubcf4\uae30', { size: 16, bold: true, pad: [16, 24, 16, 6] }),
    tx(nm + '\uc758 \uc704\uce58\ub97c \uc2e4\uc2dc\uac04\uc73c\ub85c \ubcf4\ub824\uba74 \uad6c\ub3c5\uc774 \ud544\uc694\ud574\uc694. \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \uc54c\ub9bc\uacfc \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc740 \uacc4\uc18d \ubb34\ub8cc\uc608\uc694.', { size: 12.5, color: 'sub', pad: [16, 0, 16, 8] }),
    panel([tx('\u2022 \ucc98\uc74c 14\uc77c\uc740 \ubb34\ub8cc\uc608\uc694 (\uae30\uac04 \uc548\uc5d0 \ud574\uc9c0\ud558\uba74 \uc694\uae08\uc774 \ub098\uac00\uc9c0 \uc54a\uc544\uc694)', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uc6d4 2,900\uc6d0 (\ubd80\uac00\uc138 \ud3ec\ud568)', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uad6c\uae00 Play \uc124\uc815 > \uc815\uae30\uacb0\uc81c\uc5d0\uc11c \uc5b8\uc81c\ub4e0 \ud574\uc9c0\ud560 \uc218 \uc788\uc5b4\uc694', { size: 13, pad: [0, 4, 0, 4] }),
      tx('\u2022 \uac19\uc740 \uad6c\uae00 \uacc4\uc815\uc73c\ub85c \ub2e4\ub978 \ud3f0\uc5d0\uc11c\ub3c4 \uad6c\ub9e4 \ubcf5\uc6d0\uc744 \ud560 \uc218 \uc788\uc5b4\uc694', { size: 13, pad: [0, 4, 0, 4] })], { pad: [12, 8, 12, 0], ip: [14, 10, 14, 10] }),
    { t: 'row', gap: 8, pad: [12, 12, 12, 0], kids: [btn('\uc6d4 2,900\uc6d0 \u00b7 14\uc77c \ubb34\ub8cc', call('sub.buy', SUB_PRODUCT, 'monthly'), gold)] },
    { t: 'row', gap: 8, pad: [12, 8, 12, 16], kids: [btn('\uad6c\ub9e4 \ubcf5\uc6d0', call('sub.restore'), { fill: 'card2', tc: 'text', line: 'border', h: 34, size: 12, bold: false })] },
  ]);
}
/** \uc5f0\uacb0\ub41c \ubd80\ubaa8\ub9c8\ub2e4(\uac00\uc871\uad6c\uc131\uc6d0 \uc774\ub984\uc740 \ubd80\ubaa8\uac00 \uc815\ud55c \uc774\ub984) \uae00\uc744 \ub530\ub85c \ub9cc\ub4e4\uc5b4 \ubcf4\ub0b8\ub2e4. mk(nm) => data */
/** \uafb8\ubbf8\uae30 \uc800\uc7a5 \uae00: "\uace0\ub978\uce5c\uad6c,\ud0ed;\ubaa8\uc790,\uc637,\uc18c\uc9c0\ud488;\u2026(8\uba85)" \u2014 \uc774 \ubaa8\uc591\ub9cc \ubc1b\ub294\ub2e4(\ubc88\ud638\ub294 -1 ~ 19). */
const WEAR_RE = /^[0-7],[0-2](;-?\d{1,2},-?\d{1,2},-?\d{1,2}){8}$/;
const wearOk = (w) => typeof w === 'string' && w.length <= 120 && WEAR_RE.test(w) && w.split(';').slice(1).every((t) => t.split(',').every((x) => +x >= -1 && +x <= 19));
/** \uc774 \ubd80\ubaa8\uc5d0\uac8c \uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0(\uc694\uccad\ud55c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc544\ub2c8\uba74 \uccab \uac00\uc871\uad6c\uc131\uc6d0)\uac00 \uafb8\ubbfc \ubaa8\uc2b5 \u2014 \uc5c6\uc73c\uba74 \ube48 \uae00. */
async function wearFor(DB, pid, cid0) {
  const kids = await childrenOf(DB, pid);
  const cid = kids.some((k) => k.cid === cid0) ? cid0 : kids[0] ? kids[0].cid : '';
  const r = cid ? await DB.prepare('SELECT w FROM wear WHERE cid=?').bind(cid).first() : null;
  return { cid, w: r ? r.w : '' };
}
/** \ubd80\ubaa8 \uc571 \ud648 \uc7a5\uba74\uc774 \ubc14\ub85c \ubc14\ub00c\ub3c4\ub85d \uc870\uc6a9\ud55c \uc54c\ub9bc(k:'wear')\uc744 \ubcf4\ub0b8\ub2e4 \u2014 \ud654\uba74\uc5d0 \uc54c\ub9bc \uce74\ub4dc\ub294 \ub728\uc9c0 \uc54a\ub294\ub2e4. */
async function wearPush(env, DB, cid, w) {
  const rs = (await DB.prepare('SELECT d.id id,d.ft ft FROM links l JOIN devices d ON d.id=l.pid JOIN gd g ON g.pid=l.pid AND g.v>=? WHERE l.cid=? AND d.ft<>\'\'').bind(GD_VER, cid).all()).results || [];
  if (rs.length) await pushRows(env, DB, rs.map((r) => ({ id: r.id, ft: r.ft, data: { k: 'wear', cid, w } })));
}
async function notifyParents(env, DB, cid, mk, all) {      // all: \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \uc804\uc778 \ubd80\ubaa8\uc5d0\uac8c\ub3c4 \ubcf4\ub0b8\ub2e4(\uae34\uae09 \ud638\ucd9c \u2014 \uc54c\ub9bc\uc5d0\ub294 \uc704\uce58\uac00 \uc5c6\uace0, \uc704\uce58\ub294 \ud655\uc778\uc744 \ub9c8\uccd0\uc57c \ubcf4\uc778\ub2e4)
  const rs = (all
    ? await DB.prepare("SELECT d.id id,d.ft ft,l.nm nm FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? AND d.ft<>''").bind(cid).all()
    : await DB.prepare("SELECT d.id id,d.ft ft,l.nm nm FROM links l JOIN devices d ON d.id=l.pid JOIN gd g ON g.pid=l.pid AND g.v>=? WHERE l.cid=? AND d.ft<>''").bind(GD_VER, cid).all()).results || [];
  const now = Date.now();
  if (rs.length) await DB.batch(rs.map((r) => DB.prepare("INSERT INTO lbs(t,cid,pid,k,src) VALUES(?,?,?,'n'," + LBS_SRC + ")").bind(now, cid, r.id, cid)));
  await pushRows(env, DB, rs.map((r) => ({ id: r.id, ft: r.ft, data: Object.assign({ cid }, mk(r.nm || '')) })));
}
const who = (nm) => (nm ? ga(nm) : '\uac00\uc871\uad6c\uc131\uc6d0\uc774');
/** s542: \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc5d0 \ubcf4\uc5ec \uc904 \ubd80\ubaa8 \ud45c\uc2dc \ud0a4(\uae30\uae30 \uc544\uc774\ub514\ub294 \ub0b4\ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4). */
async function famKey(pid) { return (await sha('fam:' + pid)).slice(0, 12); }
/** \uc9c0\uae08 \uc54c\ub9bc\uc744 \uc2e4\uc81c\ub85c \ubc1b\uc744 \uc218 \uc788\ub294 \ubd80\ubaa8 \uc218(notifyParents \uc640 \uac19\uc740 \uc870\uac74) \u2014 0 \uc774\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc5d0 "\uc54c\ub9bc\uc774 \uac00\uc9c0 \uc54a\uc544\uc694" \ub77c\uace0 \uc54c\ub824 \uc900\ub2e4. */
async function pushable(DB, cid, all) {
  const r = all
    ? await DB.prepare("SELECT COUNT(*) n FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? AND d.ft<>'' AND d.fo=0").bind(cid).first()
    : await DB.prepare("SELECT COUNT(*) n FROM links l JOIN devices d ON d.id=l.pid JOIN gd g ON g.pid=l.pid AND g.v>=? WHERE l.cid=? AND d.ft<>'' AND d.fo=0").bind(GD_VER, cid).first();
  return (r && r.n) || 0;
}
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uae34\uae09 \ud638\ucd9c \u00b7 \uc548\uc804\ud558\uac8c \ub3c4\ucc29 \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918(s399) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub204\ub974\uba74(\uac00\uc871\uad6c\uc131\uc6d0 \uc571 /c/call) \uc11c\ubc84\uac00 \uae30\ub85d\ud558\uace0 \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9b0\ub2e4. \uc54c\ub9bc \uae00\uc5d0\ub294 \uc88c\ud45c\uac00 \uc5c6\uace0(\uc7a5\uc18c \uc774\ub984\ub9cc), \uc88c\ud45c\ub294 \ubd80\ubaa8\uac00 \ud655\uc778\uc744 \ub9c8\uce5c \ud654\uba74\uc5d0\uc11c\ub9cc \ubcf4\uc778\ub2e4.
const CALL_GAP = { sos: 60000, pick: 5 * 60000, arr: 2 * 60000 };          // \uac19\uc740 \uac83\uc744 \uc774 \uc2dc\uac04 \uc548\uc5d0 \ub610 \ub204\ub974\uba74 \uc0c8\ub85c \ub9cc\ub4e4\uc9c0 \uc54a\ub294\ub2e4(\uc2e4\uc218\ub85c \uc5ec\ub7ec \ubc88 \ub20c\ub7ec\ub3c4 \uc54c\ub9bc \ud3ed\ud0c4 \uc5c6\uc74c)
const CALL_OPEN_MS = 3 * 3600000, CALL_KEEP = 7 * 86400000, CALL_NEAR_M = 150;
async function nearPlaceName(DB, cid, la, lo) {
  const ps = (await DB.prepare('SELECT name,la,lo FROM places WHERE cid=?').bind(cid).all()).results || [];
  let best = null, bd = CALL_NEAR_M + 1;
  for (const p of ps) { const d = hav(la, lo, p.la, p.lo); if (d < bd) { bd = d; best = p.name; } }
  return best || '';
}
/** s415: \ud638\ucd9c \ud31d\uc5c5(\uac00\uc6b4\ub370)\uc5d0 \ubb50\ub77c\uace0 \uc4f0\uace0 \u00b7 \uc5b4\ub5a4 \ub2e8\ucd94\uac00 \uc788\uace0 \u00b7 \uc800\uc808\ub85c \ub730\uc9c0\ub294 \uc5d4\uc9c4\uc774 \uc815\ud55c\ub2e4. \uc571\uc740 \uc774 \uac12\uc73c\ub85c \uadf8\ub9ac\uae30\ub9cc \ud55c\ub2e4(\ud478\uc2dc\uc5d0\ub3c4 \uac19\uc740 \uac12\uc774 \uc2e4\ub824 \uac00\uc871 \ud0ed \ubc16\uc5d0\uc11c\ub3c4 \uac19\uc740 \ud31d\uc5c5\uc774 \ub72c\ub2e4).
 *  c: {id,k,t,la,lo,pl,st}  st 0 = \uc544\uc9c1 \ud655\uc778 \uc804(\uc800\uc808\ub85c \ub72c\ub2e4) \u00b7 1 = \ud655\uc778\ud568(\ud5c8\ube0c \uc904\uc744 \ub20c\ub7ec '\ub9cc\ub0ac\uc5b4\uc694') */
function callPopData(c, nm, withLoc) {
  const sos = c.k === 'sos', arr = c.k === 'arr';
  const sub = clock(c.t) + (c.pl ? ' \u00b7 ' + c.pl + ' \uadfc\ucc98' : '') + (arr ? '' : c.st === 1 ? ' \u00b7 \uac00\uc871 \uc911 \ud55c \ubd84\uc774 \ud655\uc778\ud588\uc5b4\uc694' : '') + (arr ? '' : (c.la || c.lo) ? ' \u00b7 \uc9c0\ub3c4\uc5d0 \ud45c\uc2dc\ud588\uc5b4\uc694' : ' \u00b7 \uc704\uce58\ub97c \uc544\uc9c1 \ubabb \ubc1b\uc558\uc5b4\uc694');
  const pt = arr ? '\u2705 ' + nm + ' \uc548\uc804\ud558\uac8c \ub3c4\ucc29\ud588\uc5b4\uc694' : sos ? '\ud83d\udea8 ' + nm + ' \uae34\uae09 \ud638\ucd9c' : '\ud83d\ude97 ' + nm + ' \ub370\ub9ac\ub7ec \uc640 \ub2ec\ub77c\uace0 \ud574\uc694';
  const st = c.st || 0;
  return { pk: c.id + ':' + st + ':' + c.t, ci: c.id || '', pt, ps: sub, bt: arr ? '\ud655\uc778' : st === 0 ? (sos ? '\ud655\uc778 \uc644\ub8cc' : '\uc9c0\uae08 \uac00\uc694') : (sos ? '\uc0c1\ud669\uc774 \ub05d\ub0ac\uc5b4\uc694' : '\ub9cc\ub0ac\uc5b4\uc694'), ka: arr ? '' : st === 0 ? 'kx.ack' : 'kx.done', au: st === 0 ? 1 : 0, k: c.k, ...(withLoc && !arr && (c.la || c.lo) ? { la: +Number(c.la).toFixed(5), lo: +Number(c.lo).toFixed(5), mp: sos ? '\uae34\uae09' : '\ub370\ub9ac\ub7ec' } : {}) };
}
/** \ud5c8\ube0c \uc751\ub2f5\uc5d0 \uc2e4\ub9ac\ub294 \ud638\ucd9c \ud31d\uc5c5(\uac00\uc7a5 \uae09\ud55c \ud558\ub098 \u2014 \uae34\uae09 \uc6b0\uc120, \uc544\ub2c8\uba74 \ucd5c\uadfc). \uc5f4\ub9b0 \ud638\ucd9c\uc774 \uc5c6\uac70\ub098 \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \uc804\uc774\uba74 null */
async function popOf(DB, pid, cid, now, callId) {
  if (!(await gdOk(DB, pid))) return null;
  const calls = (await DB.prepare("SELECT id,k,t,la,lo,pl,st FROM calls WHERE cid=? AND k IN ('sos','pick') AND st IN (0,1) AND t>? ORDER BY t DESC LIMIT 2").bind(cid, now - CALL_OPEN_MS).all()).results || [];
  const c = (callId && calls.find((x) => x.id === callId)) || calls.find((x) => x.k === 'sos') || calls[0];
  if (!c) return null;
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid);
  return callPopData(c, nmOf(cur), true);          // \ud5c8\ube0c \uc751\ub2f5\uc740 \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778\uc744 \ub9c8\uce5c \ubd80\ubaa8\uc5d0\uac8c\ub9cc \uac00\ubbc0\ub85c \uc88c\ud45c(\uc9c0\ub3c4\uc6a9)\ub97c \ud568\uaed8 \uc2e3\ub294\ub2e4 \u2014 \ud478\uc2dc\uc5d0\ub294 \uc2e3\uc9c0 \uc54a\ub294\ub2e4
}
const callAck = (k) => (k === 'sos' ? '\uac00\uc871\uc774 \ud655\uc778\ud588\uc5b4\uc694' : '\uac00\uc871\uc774 \ub370\ub9ac\ub7ec \uac00\uace0 \uc788\uc5b4\uc694');
const callDone = (k) => (k === 'sos' ? '\uac00\uc871\uc774 \uc0c1\ud669\uc774 \ub05d\ub0ac\ub2e4\uace0 \ud588\uc5b4\uc694' : '\uac00\uc871\uc744 \ub9cc\ub0ac\uc5b4\uc694 \ud83d\ude0a');
async function callRequest(env, DB, cid, body, now) {
  const k = String(body.k || '');
  if (!CALL_GAP[k]) return { err: '\ud615\uc2dd\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694' };
  const linked = await linkedCount(DB, cid);
  if (linked === 0) return { ok: true, linked: 0 };
  const np = await pushable(DB, cid, k === 'sos');                     // \uc54c\ub9bc\uc744 \ubc1b\uc744 \uc218 \uc788\ub294 \ubd80\ubaa8 \uc218(0 \uc774\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc548\ub0b4\ud55c\ub2e4)
  const npw = np ? '' : (await pushable(DB, cid, true)) ? 'gd' : 'ft';          // s543: \ubabb \ubc1b\ub294 \uae4c\ub2ed \u2014 gd \ubd80\ubaa8 \ud655\uc778 \uc804 \u00b7 ft \ubd80\ubaa8 \ud3f0 \uc54c\ub9bc \uaebc\uc9d0(\uc571\uc774 \ub9de\ub294 \uae00\uc744 \ubcf4\uc778\ub2e4)
  let la = Number(body.la), lo = Number(body.lo);
  let has = body.la != null && body.lo != null && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 85 && Math.abs(lo) <= 180 && (la || lo);
  if (!has) { const l = await DB.prepare('SELECT la,lo,t FROM loc WHERE cid=?').bind(cid).first(); if (l && now - l.t < 30 * 60000) { la = l.la; lo = l.lo; has = true; } }
  if (body.op === 'cancel') {
    if (k === 'arr') return { err: '\ud615\uc2dd\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694' };
    const r = await DB.prepare('UPDATE calls SET st=2,at=? WHERE cid=? AND k=? AND st IN (0,1) AND t>?').bind(now, cid, k, now - CALL_OPEN_MS).run();
    if (r && r.meta && r.meta.changes > 0) {
      await bump(DB, cid);
      later(notifyParents(env, DB, cid, (nm) => ({ k: 'callx', title: k === 'sos' ? '\uae34\uae09 \ud638\ucd9c \ucde8\uc18c' : '\uae38\ub3d9\ubb34', body: who(nm) + (k === 'sos' ? ' \uae34\uae09 \ud638\ucd9c\uc744 \ucde8\uc18c\ud588\uc5b4\uc694. \uad1c\ucc2e\ub2e4\uace0 \ud574\uc694' : ' \ub370\ub9ac\ub7ec \uc640 \ub2ec\ub77c\ub294 \uc694\uccad\uc744 \ucde8\uc18c\ud588\uc5b4\uc694'), tag: k }), k === 'sos'));
    }
    return { ok: true, linked };
  }
  const last = await DB.prepare('SELECT id,t,st FROM calls WHERE cid=? AND k=? ORDER BY t DESC LIMIT 1').bind(cid, k).first();
  if (last && last.st !== 2 && now - last.t < CALL_GAP[k]) return { ok: true, id: last.id, dup: 1, linked, np, npw };
  const place = has ? await nearPlaceName(DB, cid, la, lo) : '';
  const keep = has && k !== 'arr';                                      // \ub3c4\ucc29 \uc54c\ub9bc\uc740 \uc88c\ud45c\ub97c \ub0a8\uae30\uc9c0 \uc54a\ub294\ub2e4(\uc7a5\uc18c \uc774\ub984\ub9cc)
  const opened = k === 'arr' ? null : await DB.prepare('SELECT id FROM calls WHERE cid=? AND k=? AND st IN (0,1) AND t>? ORDER BY t DESC LIMIT 1').bind(cid, k, now - CALL_OPEN_MS).first();
  let id;
  if (opened) {                                                         // \uc544\uc9c1 \uc548 \ub05d\ub09c \ud638\ucd9c\uc744 \ub610 \ub204\ub974\uba74 \uce74\ub4dc\ub97c \ub298\ub9ac\uc9c0 \uc54a\uace0 \uadf8 \uce74\ub4dc\ub97c \uc0c8\ub85c(\ubbf8\ud655\uc778\uc73c\ub85c) \uc62c\ub9ac\uace0 \ub2e4\uc2dc \uc54c\ub9b0\ub2e4
    id = opened.id;
    await DB.prepare('UPDATE calls SET t=?,la=?,lo=?,pl=?,st=0,at=0,rn=0 WHERE id=?').bind(now, keep ? la : 0, keep ? lo : 0, place, id).run();
  } else {
    id = rid();
    await DB.prepare('INSERT INTO calls(id,cid,k,t,la,lo,pl,st,at) VALUES(?,?,?,?,?,?,?,0,0)').bind(id, cid, k, now, keep ? la : 0, keep ? lo : 0, place).run();
  }
  if (!opened) await mxAdd(DB, 'call_' + k, now);
  await ev(DB, cid, k, place, now);
  const near = place ? ' \u00b7 ' + place + ' \uadfc\ucc98' : '';
  const pc = { id, k, t: now, la: keep ? la : 0, lo: keep ? lo : 0, pl: place, st: 0 };
  later(notifyParents(env, DB, cid, (nm) => Object.assign(callPopData(pc, nm || '\uac00\uc871\uad6c\uc131\uc6d0'), (k === 'sos'
    ? { k: 'sos', title: '\ud83d\udea8 \uae34\uae09 \ud638\ucd9c', body: who(nm) + ' \uae34\uae09 \ud638\ucd9c\uc744 \ud588\uc5b4\uc694. \uc9c0\uae08 \uae38\ub3d9\ubb34\ub97c \uc5f4\uc5b4 \ud655\uc778\ud574 \uc8fc\uc138\uc694', tag: 'sos' }
    : k === 'pick' ? { k: 'pick', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ub370\ub9ac\ub7ec \uc640 \ub2ec\ub77c\uace0 \ud574\uc694' + near, tag: 'pick' }
      : { k: 'arr', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \uc548\uc804\ud558\uac8c \ub3c4\ucc29\ud588\ub2e4\uace0 \uc54c\ub838\uc5b4\uc694' + near + ' \u00b7 ' + clock(now), tag: 'arr' })), k === 'sos'));
  return { ok: true, id, linked, np, npw };
}
/** s588: \uae34\uae09 \ud638\ucd9c\uc744 \uac00\uc871 \ub204\uad6c\ub3c4 \ud655\uc778\ud558\uc9c0 \uc54a\uc558\uc73c\uba74 \uc57d 1\ubd84 \u00b7 3\ubd84 \ub4a4\uc5d0 \ud55c \ubc88\uc529 \ub354 \uc6b8\ub9b0\ub2e4(\ud06c\ub860\uc774 1\ubd84\ub9c8\ub2e4 \ubcf8\ub2e4). \ud655\uc778 \u00b7 \ucde8\uc18c\ud558\uba74 \uba48\ucd98\ub2e4. */
const SOS_AGAIN = [50000, 170000, 590000], SOS_AGAIN_MAX = 15 * 60000;          // s589: \uc14b\uc9f8(10\ubd84)\ub294 \uc18c\ub9ac\ub97c \uba48\ucd94\ub77c\ub294 \ub73b(quiet) \u2014 \uae38\ub3d9\ubb34\uac00 \ud655\uc778\ud560 \ub54c\uae4c\uc9c0 \uacc4\uc18d \uc6b8\ub9ac\ubbc0\ub85c, \uc544\ubb34\ub3c4 \uc5c6\ub294 \ud3f0\uc774 \ub05d\uc5c6\uc774 \uc6b8\ub9ac\uc9c0 \uc54a\uac8c
async function sosAgain(env, DB, now) {
  const rows = (await DB.prepare("SELECT id,cid,k,t,la,lo,pl,st,rn FROM calls WHERE k='sos' AND st=0 AND rn<? AND t<=? AND t>? LIMIT 200").bind(SOS_AGAIN.length, now - SOS_AGAIN[0], now - SOS_AGAIN_MAX).all()).results || [];
  await inChunks(rows, 20, async (c) => {
    if (now - c.t < SOS_AGAIN[c.rn]) return;
    const u = await DB.prepare('UPDATE calls SET rn=? WHERE id=? AND st=0 AND rn=? AND t=?').bind(c.rn + 1, c.id, c.rn, c.t).run();          // \uba3c\uc800 \uc7a1\uc740 \ucabd\ub9cc \ubcf4\ub0b8\ub2e4
    if (!(u && u.meta && u.meta.changes > 0)) return;
    const min = Math.max(1, Math.round((now - c.t) / 60000));
    await notifyParents(env, DB, c.cid, (nm) => Object.assign(callPopData(c, nm || '\uac00\uc871\uad6c\uc131\uc6d0'), { k: 'sos', title: '\ud83d\udea8 \uae34\uae09 \ud638\ucd9c \u00b7 \uc544\uc9c1 \ud655\uc778 \uc804', body: who(nm) + ' ' + min + '\ubd84 \uc804\uc5d0 \uae34\uae09 \ud638\ucd9c\uc744 \ud588\uc5b4\uc694. \uc9c0\uae08 \uae38\ub3d9\ubb34\ub97c \uc5f4\uc5b4 \ud655\uc778\ud574 \uc8fc\uc138\uc694', tag: 'sos', ...(c.rn >= 2 ? { quiet: 1 } : {}) }), true);
    await bump(DB, c.cid);
  });
}
/** \uac19\uc740 \uc77c\uc744 \ub450 \ubc88 \ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4(\ube44\ud2b8\uac00 \ucc98\uc74c \ucf1c\uc9c8 \ub54c\ub9cc true) */
async function once(DB, id, bit) {
  const r = await DB.prepare('UPDATE trips SET pn=pn|? WHERE id=? AND (pn&?)=0').bind(bit, id, bit).run();
  return !!(r && r.meta && r.meta.changes > 0);
}
/** s588: \uc704\uce58\uac00 \uc548 \uc624\uac70\ub098 \ub04a\uae38 \uc218 \uc788\ub294 \uae4c\ub2ed \u2014 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc54c\ub824 \uc900 \uc0c1\ud0dc\ub97c \uac00\uc871 \ud654\uba74 \uae00\ub85c. */
const LOC_WHY = { no: '\ud3f0\uc758 \uc704\uce58 \uad8c\ud55c\uc774 \uaebc\uc838 \uc788\uc5b4\uc694', gps: '\ud3f0\uc758 \uc704\uce58 \uae30\ub2a5\uc774 \uaebc\uc838 \uc788\uc5b4\uc694', crs: "\ud3f0\uc5d0\uc11c '\uc815\ud655\ud55c \uc704\uce58'\uac00 \uaebc\uc838 \uc788\uc5b4\uc694", bg: "\ud3f0 \uc704\uce58\uac00 '\uc571 \uc0ac\uc6a9 \uc911\uc5d0\ub9cc'\uc774\ub77c \ub04a\uacbc\uc5b4\uc694" };
/** \uc704\uce58\uac00 \uc544\uc608 \uc548 \uc624\uac8c \ud558\ub294 \uae4c\ub2ed\uc774\uace0, \uadf8 \ub4a4\ub85c \uc704\uce58\uac00 \ub2e4\uc2dc \uc628 \uc801\uc774 \uc5c6\ub2e4. */
const whyCut = (c, loc) => !!(c && c.why && c.why !== 'bg' && LOC_WHY[c.why] && (!loc || loc.t < c.whyt + 120000));
const FB_MAX = 1000, FB_DAY = 5, FB_KEEP = 365 * 86400000;
const cut = (x, n) => (x.length > n ? x.slice(0, n - 1) + '\u2026' : x);

/** \ub4f1\ub85d \uc7a5\uc18c\uc5d0 \ub4e4\uc5b4\uc624\uac70\ub098 \ubc97\uc5b4\ub098\uba74 \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9b0\ub2e4(\uac19\uc740 \uacf3 \u00b7 \uac19\uc740 \uc77c\uc740 5\ubd84\uc5d0 \ud55c \ubc88 \u2014 GPS \ud754\ub4e4\ub9bc \u00b7 \uc624\uac00\ub294 \uac83 \ubc29\uc9c0). \ub3c4\ucc29 \ud655\uc778\uc744 \ub20c\ub7ec \ub454 \uacf3('\ucd9c\ubc1c'\ud55c \uc774\ub3d9)\uc740 \uadf8\ucabd \uc54c\ub9bc\uc774 \uc788\uc5b4 '\uc654\uc5b4\uc694'\ub294 \uc0dd\ub7b5. */
async function zoneAlert(env, DB, cid, kind, plId, name, now, pt) {
  const key = cid + ':' + plId + ':' + kind;
  const zr = await DB.prepare('INSERT INTO zt(k,t) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET t=excluded.t WHERE zt.t<?').bind(key, now, now - 5 * 60000).run();      // 5\ubd84 \uc548\uc5d0 \uc774\ubbf8 \ubcf4\ub0c8\uc73c\uba74 \ubc14\ub00c\ub294 \uac83\uc774 \uc5c6\ub2e4(\uc6cc\ucee4 \uc778\uc2a4\ud134\uc2a4\uac00 \ub2ec\ub77c\ub3c4 \ud55c \ubc88\ub9cc)
  if (!(zr && zr.meta && zr.meta.changes > 0)) return false;
  if (kind === 'at') { const g = await DB.prepare("SELECT 1 a FROM trips WHERE cid=? AND pl=? AND st='go' AND day=?").bind(cid, plId, kstParts(now).ds).first(); if (g) return false; }
  await notifyParents(env, DB, cid, (nm) => ({ k: 'zone', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + name + (kind === 'at' ? ' \uadfc\ucc98\uc5d0 \uc654\uc5b4\uc694' : kind === 'in' ? '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694' + (pt ? ' (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' : '') : '\uc5d0\uc11c \uba40\uc5b4\uc84c\uc5b4\uc694') + ' \u00b7 ' + clock(now), tag: 'zone' + plId }));
  return true;
}
/** \ub3c4\ucc29(50m \uc548): \uadf8\ub0a0 '\ucd9c\ubc1c'\ud55c \uae38\uc774 \uc788\uc73c\uba74 \ub3c4\ucc29\uc744 \ud655\uc778\ud574 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\ub97c \uc8fc\uace0(\uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub2e8\ucd94\ub97c \uc548 \ub20c\ub7ec\ub3c4), \uc5c6\uc73c\uba74 '\ub3c4\ucc29\ud588\uc5b4\uc694' \uc54c\ub9bc\ub9cc \ubcf4\ub0b8\ub2e4. */
async function arriveAuto(env, DB, cid, plId, name, now) {
  const tr = await DB.prepare("SELECT id FROM trips WHERE cid=? AND pl=? AND day=? AND st='go'").bind(cid, plId, kstParts(now).ds).first();
  if (tr) {
    const r = await DB.prepare("UPDATE trips SET st='done', tc=?, ta=CASE WHEN ta=0 THEN ? ELSE ta END WHERE id=? AND st='go'").bind(now, now, tr.id).run();
    if (r && r.meta && r.meta.changes > 0) {
      const paid = await arrivePay(DB, cid, plId, now);
      await ev(DB, cid, 'done', name, now);
      if (await once(DB, tr.id, 4)) await notifyParents(env, DB, cid, (nm) => ({ k: 'done', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + name + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694' + (paid ? ' (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' : ''), tag: 'trip' + tr.id }));
    }
    return;
  }
  const paid2 = await arrivePay(DB, cid, plId, now);                 // s422: \ucd9c\ubc1c \ub2e8\ucd94 \u00b7 \uc2dc\uac01 \uaddc\uce59\uc774 \uc5c6\uc5b4\ub3c4 \ub4f1\ub85d\ud55c \uc7a5\uc18c\uc5d0 \ub3c4\ucc29\ud558\uba74 \ud3ec\uc778\ud2b8(\uadf8\ub0a0 \uadf8 \uc7a5\uc18c \uccab \ub3c4\ucc29\ub9cc)
  if (await zoneAlert(env, DB, cid, 'in', plId, name, now, paid2)) await ev(DB, cid, 'in', name, now);
}
/** s589: \uc778\ud130\ub137\uc774 \ub04a\uae34 \ucc44 \ub2e4\ub2cc \uae38\uc774 \ub4a4\ub2a6\uac8c \ub2e4 \uc654\ub2e4 \u2014 \uadf8 \uae38\uc5d0\uc11c \ub4f1\ub85d \uc7a5\uc18c\uc5d0 \ub3c4\ucc29\ud55c \ub54c\ub97c \ucc3e\uc544 '\uc5b8\uc81c \ub3c4\ucc29\ud588\ub294\uc9c0' \ub97c \ubc14\ub85c\uc7a1\uc544 \uc54c\ub9b0\ub2e4(\uc804\uc5d0\ub294 "\ub3c4\ucc29\ud558\uc9c0 \uc54a\uc558\uc5b4\uc694" \ub9cc \uac00\uace0 \ub05d\uc774\uc5c8\ub2e4).
 *  \ub3cc\ub824\uc8fc\ub294 \uac12: here \uc9c0\uae08\ub3c4 \uc788\ub294 \uc7a5\uc18c \ubc88\ud638(\uadf8 \uc7a5\uc18c\uc758 '\ubc29\uae08 \ub3c4\ucc29' \uc54c\ub9bc\uc740 \ub2e4\uc2dc \ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4) \u00b7 left \ub04a\uae34 \ub3d9\uc548 \ub5a0\ub09c \uc7a5\uc18c\ub4e4(\uc9c0\uae08 \uc2dc\uac01\uc73c\ub85c '\uba40\uc5b4\uc84c\uc5b4\uc694' \ub97c \ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4) */
const LATE_MS = 5 * 60000, LOST_MS = 12 * 60000;
async function lateSweep(env, DB, cid, pls, la, lo, now, from) {
  const st = await DB.prepare('SELECT rtu,dt,cl,dla,dlo FROM rtst WHERE cid=?').bind(cid).first();
  const rows = await walkRows(DB, cid, Math.max(from - 60000, now - DAY), now), found = [];
  for (const q of pls) {
    let on = null;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], d = hav(r.la, r.lo, q.la, q.lo);
      if (on && d > HERE_M + 60) { found.push({ k: 'lv', q, t: r.t }); on = null; continue; }
      if (on || d > ARR_AUTO_M) continue;
      let j = i; while (j + 1 < rows.length && hav(rows[j + 1].la, rows[j + 1].lo, q.la, q.lo) <= ARR_AUTO_M + 30) j++;          // \uc9c0\ub098\uce58\uae30\ub9cc \ud55c \uac83\uc740 \ub3c4\ucc29\uc774 \uc544\ub2c8\ub2e4: \uadf8 \uc5b8\uc800\ub9ac\uc5d0 2\ubd84 \ub118\uac8c \uc788\uc5c8\uac70\ub098 \uac70\uae30\uc11c \uae30\ub85d\uc774 \uba48\ucdc4\ub2e4
      if (j + 1 < rows.length && rows[j + 1].t - r.t < 2 * 60000) { i = j; continue; }
      on = r; found.push({ k: 'in', q, t: r.t });
    }
  }
  found.sort((x, y) => x.t - y.t);
  let told = 0; const left = [];
  for (const f of found.slice(-12)) {
    if (f.k === 'lv' && f.t > now - LATE_MS) continue;                    // \ubc29\uae08 \ub5a0\ub09c \uac83\uc740 \uc544\ub798\uc758 \ud3c9\uc18c \ud750\ub984\uc774 \uc54c\ub9b0\ub2e4
    const seen = await DB.prepare("SELECT 1 a FROM evs WHERE cid=? AND x=? AND t>? AND t<? AND k IN " + (f.k === 'in' ? "('in','done','at')" : "('lv')") + ' LIMIT 1').bind(cid, f.q.name.slice(0, 40), f.t - 15 * 60000, f.t + 15 * 60000).first();
    if (seen) continue;                                                  // \uadf8\ub54c \uc774\ubbf8 \uc54c\ub838\ub2e4
    if (f.k === 'lv') { left.push(f.q.id); await ev(DB, cid, 'lv', f.q.name, f.t); continue; }
    await DB.prepare("UPDATE trips SET ta=CASE WHEN ta=0 THEN ? ELSE ta END, tc=CASE WHEN st='go' AND tc=0 THEN ? ELSE tc END, pn=pn|12, st=CASE WHEN st='go' THEN 'done' ELSE st END WHERE cid=? AND pl=? AND day=? AND tc=0").bind(f.t, f.t, cid, f.q.id, kstParts(f.t).ds).run();
    const paid = await arrivePay(DB, cid, f.q.id, f.t);
    await ev(DB, cid, 'in', f.q.name, f.t);
    if (told++ < 3) await notifyParents(env, DB, cid, (nm) => ({ k: 'zone', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + evWhen(f.t, now) + '\uc5d0 ' + f.q.name + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694' + (paid ? ' (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' : '') + (f.t > now - LATE_MS ? '' : ' \u00b7 \uc778\ud130\ub137\uc774 \ub04a\uaca8 \uc9c0\uae08 \uc54c\ub824 \ub4dc\ub824\uc694'), tag: 'zone' + f.q.id }));
  }
  // \uc9d1\uc5d0\uc11c \ub098\uac00 \ub04a\uae34 \ucc44 \ub2e4\ub2c8\ub2e4 \uc9d1\uc5d0 \ub3cc\uc544\uc640 \uc5f0\uacb0\ub41c \ud3f0 \u2014 \uc11c\ubc84\uac00 \ubcf4\uae30\uc5d4 \uc904\uace7 \uc9d1\uc774\ub77c \uae38\uc744 \ub2eb\uc744 \uc77c\uc774 \uc5c6\uc5c8\ub2e4. \ub2a6\uac8c \uc628 \uae30\ub85d\uc73c\ub85c \uadf8 \uc0ac\uc774\uc758 \uae38\ub4e4\uc744 \uc800\uc7a5\ud55c\ub2e4(\ub2e4\ub978 \uacf3\uc5d0\uc11c \uc5f0\uacb0\ub418\uba74 \uac70\uae30\uc11c 10\ubd84 \uba38\ubb3c \ub54c routeStep \uc774 \ub098\ub220 \uc800\uc7a5\ud55c\ub2e4)
  if (st && st.cl && hav(st.dla, st.dlo, la, lo) <= RT_DWELL_M) {
    const rs = await walkRows(DB, cid, Math.max(st.rtu || 0, st.dt) + 1, now);
    if (rs.length) { await rtSave(DB, cid, rs, { t1: rs[rs.length - 1].t, from: null, to: null, sn: '', en: '' }, now); await DB.prepare('UPDATE rtst SET rtu=? WHERE cid=?').bind(rs[rs.length - 1].t, cid).run(); }
  }
  let here = ''; for (const q of pls) if (hav(la, lo, q.la, q.lo) <= ARR_AUTO_M + 30 && found.some((f) => f.k === 'in' && f.q.id === q.id)) here = q.id;
  return { here, left };
}
/** \ubc30\ud130\ub9ac\uac00 \ub0ae\uc73c\uba74 \ubd80\ubaa8\uc5d0\uac8c(3\uc2dc\uac04\uc5d0 \ud55c \ubc88) */
async function battAlert(env, DB, cid, bt, now) {
  await DB.prepare('INSERT OR IGNORE INTO cst(cid) VALUES(?)').bind(cid).run();
  const r = await DB.prepare('UPDATE cst SET lb=? WHERE cid=? AND lb<?').bind(now, cid, now - BATT_GAP).run();
  if (!(r && r.meta && r.meta.changes > 0)) return false;
  await bump(DB, cid);
  await notifyParents(env, DB, cid, (nm) => ({ k: 'batt', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ud3f0 \ubc30\ud130\ub9ac\uac00 ' + bt + '% \uc608\uc694. \uace7 \uc704\uce58\uac00 \ub04a\uae38 \uc218 \uc788\uc5b4\uc694', tag: 'batt' }));
  return true;
}
/** 1\ubd84\ub9c8\ub2e4(\ud06c\ub860) \uc548\uc804 \uc810\uac80: \uc704\uce58 \ub04a\uae40 \u00b7 \ub0a0\uc528. fetchFn \uc740 \uc2dc\ud5d8\uc5d0\uc11c \ubc14\uafd4 \ub07c\uc6b4\ub2e4. */
async function safetyCron(env, DB, now, fetchFn) {
  const kp = kstParts(now), night = kp.h >= 23 || kp.h < 6;
  const rows = (await DB.prepare('SELECT o.cid cid, o.t t, o.la la, o.lo lo, o.dn dn, c.sh sh, c.stl stl, c.wx wx, c.why why, c.whyt whyt FROM (SELECT DISTINCT cid FROM links) l JOIN loc o ON o.cid=l.cid LEFT JOIN cst c ON c.cid=l.cid').all()).results || [];
  for (const r of rows) {
    const fresh = now - r.t < STALE_MS;
    if (fresh && r.stl) await DB.prepare('UPDATE cst SET stl=0 WHERE cid=?').bind(r.cid).run();
    if (!fresh && !r.stl && r.sh !== 0 && !whyCut(r, r) && !night && now - r.t < 48 * 3600000) {
      await DB.prepare('INSERT OR IGNORE INTO cst(cid) VALUES(?)').bind(r.cid).run();
      const u = await DB.prepare('UPDATE cst SET stl=1 WHERE cid=? AND stl=0').bind(r.cid).run();
      if (u && u.meta && u.meta.changes > 0) {
        await bump(DB, r.cid);
        const dong = dongOf(r.dn);
        await notifyParents(env, DB, r.cid, (nm) => ({ k: 'stale', title: '\uae38\ub3d9\ubb34', body: (nm || '\uac00\uc871\uad6c\uc131\uc6d0') + ' \uc704\uce58\uac00 ' + ago(now - r.t).replace(' \uc804', '') + ' \ub3d9\uc548 \ub4e4\uc5b4\uc624\uc9c0 \uc54a\uc544\uc694 \u00b7 \ub9c8\uc9c0\ub9c9 ' + (dong ? dong + ' ' : '') + clock(r.t) + (r.why === 'bg' ? " \u00b7 \ud3f0\uc758 \uc704\uce58 \uad8c\ud55c\uc774 '\uc571 \uc0ac\uc6a9 \uc911\uc5d0\ub9cc'\uc774\uc5d0\uc694" : ''), tag: 'stale' }));
      }
    }
    if (kp.h * 60 + kp.mi >= WX_AT && kp.h < 11 && String(r.wx || '') !== String(kp.ds) && now - r.t < 24 * 3600000) {
      try {
        const q = 'latitude=' + r.la.toFixed(2) + '&longitude=' + r.lo.toFixed(2) + '&timezone=Asia%2FSeoul&forecast_days=1';
        const [w, a] = await Promise.all([
          fetchFn('https://api.open-meteo.com/v1/forecast?' + q + '&hourly=precipitation_probability,precipitation,snowfall,apparent_temperature').then((x) => (x.ok ? x.json() : null)),
          fetchFn('https://air-quality-api.open-meteo.com/v1/air-quality?' + q + '&hourly=pm10,pm2_5').then((x) => (x.ok ? x.json() : null)).catch(() => null),
        ]);
        if (!w || !w.hourly) continue;                                           // \ubabb \ubc1b\uc558\ub2e4 \u2014 \ub2e4\uc74c \ubd84\uc5d0 \ub2e4\uc2dc(11\uc2dc\uae4c\uc9c0)
        await DB.prepare('INSERT OR IGNORE INTO cst(cid) VALUES(?)').bind(r.cid).run();
        await DB.prepare('UPDATE cst SET wx=? WHERE cid=?').bind(String(kp.ds), r.cid).run();
        const items = wxDecide(w.hourly, a && a.hourly);
        if (items.length) await notifyParents(env, DB, r.cid, (nm) => ({ k: 'wx', title: '\uae38\ub3d9\ubb34 \u00b7 \uc624\ub298 \ub0a0\uc528', body: cut((nm || '\uac00\uc871\uad6c\uc131\uc6d0') + ' \uc624\ub298 \ub0ae \u2014 ' + items.map((i) => i.s).join(' \u00b7 '), 110), tag: 'wx' }));
      } catch (e) { /* \ub0a0\uc528\ub97c \ubabb \ubc1b\uc544\ub3c4 \ub2e4\ub978 \uc77c\uc740 \uacc4\uc18d */ }
    }
  }
}
/** 1\ubd84\ub9c8\ub2e4(\ud06c\ub860): \uc2dc\uac01\uc774 \ub418\uc5b4 \uc0dd\uae30\ub294 \uc77c \u2014 30\ubd84 \uc804 \uc54c\ub9bc(\uac00\uc871\uad6c\uc131\uc6d0) \u00b7 \uc57d\uc18d \uc2dc\uac01\uc774 \uc9c0\ub098\ub3c4 \ub3c4\ucc29\ud558\uc9c0 \uc54a\uc74c(\ubd80\ubaa8) */
/** \uc624\ub798 \uc313\uc544 \ub450\uc9c0 \uc54a\ub294\ub2e4(\uac1c\uc778\uc815\ubcf4): \uc9c0\ub09c \uacbd\ub85c 7\uc77c \u00b7 \uba38\ubb38 \uacf3 30\uc77c \u00b7 \ub3c4\ucc29/\ucd9c\ubc1c \uc54c\ub9bc \uc2dc\uac01 \ud558\ub8e8. 10\ubd84\uc5d0 \ud55c \ubc88\ub9cc \ub3c8\ub2e4. */
let prunedOldAt = 0;
/** s542: \uc5f0\uacb0\uc774 \ud558\ub098\ub3c4 \ub0a8\uc9c0 \uc54a\uc740 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uac00\uc871 \uae30\ub85d\uc744 \ubaa8\ub450 \uc9c0\uc6b4\ub2e4 \u2014 \uc704\uce58 \u00b7 \uc9c0\ub09c \uae38 \u00b7 \uc7a5\uc18c \u00b7 \ud638\ucd9c \u00b7 \ub300\ud654 \u00b7 \ubbf8\uc158 \u00b7 \uc751\uc6d0.
 *  \ub3d9\uc758 \ud654\uba74\uc758 '\uc5f0\uacb0\uc744 \ub04a\uc73c\uba74 \ubc14\ub85c \ubaa8\ub450 \uc9c0\uc6cc\uc838\uc694' \uadf8\ub300\ub85c. \uc0c8\ub85c \uc5f0\uacb0\ud55c \uac00\uc871\uc774 \uc608\uc804 \uac00\uc871\uc758 \ub300\ud654 \u00b7 \ubbf8\uc158\uc744 \ubcf4\uc9c0 \uc54a\ub294\ub2e4.
 *  \uac00\uc871\uad6c\uc131\uc6d0 \uc790\uc2e0\uc758 \uac83(\ubcc4 \u00b7 \uafb8\ubbfc \ubaa8\uc2b5)\uc740 \ub0a8\uae34\ub2e4. */
function wipeStmts(DB, cid) {
  return ['loc', 'locs', 'trk', 'routes', 'rtst', 'cst', 'stops', 'drafts', 'codes', 'places', 'trips', 'cheers', 'evs', 'calls', 'chat', 'chat_rd', 'quests'].map((t) => DB.prepare('DELETE FROM ' + t + ' WHERE cid=?').bind(cid))
    .concat([DB.prepare("DELETE FROM zt WHERE k LIKE ?").bind(cid + ':%')]);
}
async function wipeChild(DB, cid) { await DB.batch(wipeStmts(DB, cid)); }
/** s542: 30\uc77c \ub118\uac8c \uc11c\ubc84\uc5d0 \uc624\uc9c0 \uc54a\uc740 \uae30\uae30(\uc9c0\uc6b4 \uc571 \u00b7 \ub2e4\uc2dc \uae50 \uc571\uc758 \uc61b \uae30\uae30)\uc758 \uc5f0\uacb0\uc744 \uc815\ub9ac\ud55c\ub2e4. \ub0a8\uc740 \uc5f0\uacb0\uc774 \uc5c6\uc73c\uba74 \uadf8 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uae30\ub85d\ub3c4 \uc9c0\uc6b4\ub2e4. */
async function pruneStale(DB, now, env) {
  const old = now - GONE_MS;
  const rows = (await DB.prepare('SELECT l.cid cid, l.pid pid, p.ft ft, p.ls pls FROM links l JOIN devices p ON p.id=l.pid JOIN devices c ON c.id=l.cid WHERE p.ls<? OR c.ls<? LIMIT 200').bind(old, old).all()).results || [];
  if (!rows.length) return 0;
  await DB.batch(rows.map((r) => DB.prepare('DELETE FROM links WHERE cid=? AND pid=?').bind(r.cid, r.pid)));
  const told = rows.filter((r) => r.ft && r.pls >= old);          // s543: \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc774 30\uc77c \ub118\uac8c \uc548 \uc640\uc11c \uc815\ub9ac\ub41c \uc5f0\uacb0 \u2014 \uc4f0\uace0 \uc788\ub294 \ubd80\ubaa8\ub294 \uc65c \uc0ac\ub77c\uc84c\ub294\uc9c0 \uc54c\ub9bc\uc73c\ub85c \uc548\ub2e4
  if (env && told.length) { try { await pushRows(env, DB, told.map((r) => ({ id: r.pid, ft: r.ft, data: { k: 'unlink', cid: r.cid, title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: '\uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc774 30\uc77c \ub118\uac8c \uc4f0\uc774\uc9c0 \uc54a\uc544 \uc5f0\uacb0\uc744 \uc815\ub9ac\ud588\uc5b4\uc694', tag: 'unlink' } }))); } catch (e) { /* \uc54c\ub9bc\uc774 \uc815\ub9ac\ub97c \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ } }
  const cids = [...new Set(rows.map((r) => r.cid))];
  for (const cid of cids) {
    if ((await linkedCount(DB, cid)) === 0) await wipeChild(DB, cid);
    await bump(DB, cid);
  }
  return rows.length;
}
async function pruneOld(DB, now, env) {
  if (now - prunedOldAt < 10 * 60000) return;
  prunedOldAt = now;
  await DB.batch([DB.prepare('DELETE FROM calls WHERE t<?').bind(now - CALL_KEEP), DB.prepare('DELETE FROM subs WHERE exp<?').bind(now - 400 * DAY), DB.prepare('DELETE FROM routes WHERE t1<?').bind(now - RT_MAX_AGE), DB.prepare('DELETE FROM stops WHERE t<?').bind(now - STRANGE_KEEP), DB.prepare('DELETE FROM zt WHERE t<?').bind(now - DAY), DB.prepare('DELETE FROM drafts WHERE t<?').bind(now - DAY), DB.prepare('DELETE FROM lbs WHERE t<?').bind(now - LBS_KEEP), DB.prepare('DELETE FROM cons WHERE t<? AND cid NOT IN (SELECT cid FROM links)').bind(now - 2 * LBS_KEEP),          /* s543: \ub3d9\uc758\ub294 \uc571\uc774 \ud55c \ubc88\ub9cc \ubcf4\ub0b4\ubbc0\ub85c, \uc544\uc9c1 \uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ub3d9\uc758 \uae30\ub85d\uc740 \uc624\ub798\ub3fc\ub3c4 \uc9c0\uc6b0\uc9c0 \uc54a\ub294\ub2e4 */
    // s542: \ubcf4\uad00 \uae30\uac04(\ub300\ud654 7\uc77c \u00b7 \uc704\uce58 \uae30\ub85d \u00b7 \ud65c\ub3d9 3\uc77c)\uc740 \uc571\uc744 \uc548 \uc4f0\ub294 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c\ub3c4 \uc9c0\ud0a8\ub2e4 \u2014 \uc804\uc5d0\ub294 \uadf8 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc571\uc744 \uc4f8 \ub54c\ub9cc \uc9c0\uc6cc\uc838 \uc624\ub798\ub41c \uae30\ub85d\uc774 \ub0a8\uc558\ub2e4
    DB.prepare('DELETE FROM chat WHERE t<?').bind(now - CHAT_KEEP), DB.prepare('DELETE FROM locs WHERE t<?').bind(now - TRAIL_KEEP), DB.prepare('DELETE FROM trk WHERE t1<?').bind(now - TRAIL_KEEP), DB.prepare('DELETE FROM evs WHERE t<?').bind(now - EV_KEEP),
    DB.prepare('DELETE FROM loc WHERE cid NOT IN (SELECT cid FROM links)'), DB.prepare('DELETE FROM codes WHERE exp<?').bind(now), DB.prepare('DELETE FROM fb WHERE t<?').bind(now - FB_KEEP)]);
  try { await pruneStale(DB, now, env); } catch (e) { /* \ub2e4\uc74c \ucc28\ub840\uc5d0 \ub2e4\uc2dc */ }          // \uc4f0\ub2e4 \ub9cc \uc7a5\uc18c \ub4f1\ub85d \u00b7 \uace0\uce58\uae30 \uc784\uc2dc\ubcf8(\uc8fc\uc18c \uac80\uc0c9\uc5b4 \ud3ec\ud568)\uc740 \ud558\ub8e8 \ub4a4 \uc9c0\uc6b4\ub2e4
}
async function cron(env) {
  const DB = wrapDB(env), now = Date.now();
  await init(DB);
  try { await sosAgain(env, DB, now); } catch (e) { /* \ub2e4\uc74c \ubd84\uc5d0 \ub2e4\uc2dc */ }          // s588: \ud655\uc778 \uc548 \ub41c \uae34\uae09 \ud638\ucd9c \u2014 \ub2e4\ub978 \uc77c\ubcf4\ub2e4 \uba3c\uc800
  await tripsCron(env, DB, now);
  try { await pruneOld(DB, now, env); } catch (e) { /* \uc815\ub9ac\uac00 \uc54c\ub9bc\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ }
  try { await encMigrate(env); } catch (e) { /* \uc61b \uc88c\ud45c \uc554\ud638\ud654 \uc62e\uae30\uae30\ub294 \uc54c\ub9bc\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ }
  try { await mxSnap(DB, now); } catch (e) { /* \uc9c0\ud45c \uc810\uac80\uc774 \uc54c\ub9bc\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ }
  try { await safetyCron(env, DB, now, (u) => fetch(u)); } catch (e) { /* \uc548\uc804 \uc810\uac80\uc774 \uc77c\uc815 \uc54c\ub9bc\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ }
}
/** n \uac1c\uc529 \ud55c\uaebc\ubc88\uc5d0(\ub3d9\uc2dc\uc5d0) \ucc98\ub9ac\ud55c\ub2e4 \u2014 \uc0ac\ub78c\uc774 \ub9ce\uc544\ub3c4 \ucc28\ub840\ub85c \uc904\uc904\uc774 \uae30\ub2e4\ub9ac\uc9c0 \uc54a\uace0, \ud55c \ubc88\uc5d0 \ub108\ubb34 \ub9ce\uc774 \uc5f4\uc9c0\ub3c4 \uc54a\ub294\ub2e4. */
async function inChunks(arr, n, fn) {
  for (let i = 0; i < arr.length; i += n) await Promise.all(arr.slice(i, i + n).map(fn));
}
async function tripsCron(env, DB, now) {
  // s424: \uc7a5\uc18c\uac00 \uc788\ub294 \uac00\uc871\uad6c\uc131\uc6d0\uc744 \ud55c \uba85\uc529 \ub3cc\uba70 \uc77d\ub358 \uac83\uc744 \ud45c \ud558\ub098\ub85c \ud55c\uaebc\ubc88\uc5d0(\uac00\uc871\uad6c\uc131\uc6d0 \uc218\uac00 \ub298\uc5b4\ub3c4 DB \ud638\ucd9c \uc218\uac00 \uac19\ub2e4). \uc624\ub298 \uc57d\uc18d \uc2dc\uac01 30\ubd84 \uc804 ~ 2\uc2dc\uac04 \uc548\uc778 \uc7a5\uc18c\uc5d0\ub9cc '\uc624\ub298 \uc77c\uc815' \uc904\uc744 \ub9cc\ub4e4\uace0, \uc0c8\ub85c \uc0dd\uae34 \uac00\uc871\uad6c\uc131\uc6d0\ub9cc \ud654\uba74\uc744 \uae68\uc6b4\ub2e4.
  const kp = kstParts(now), ds0 = dayStart(now);
  const made = await DB.prepare("INSERT OR IGNORE INTO trips(id,cid,pl,day,st,tn) SELECT id||':'||CAST(?1 AS INTEGER), cid, id, CAST(?1 AS INTEGER), 'due', ?2 FROM places WHERE ((days >> ?3) & 1)=1 AND (hh*60+mm)*60000 >= ?4 AND (hh*60+mm)*60000 <= ?5").bind(kp.ds, now, kp.wd, now - ds0 - STAY, now - ds0 + LEAD).run();
  if (made && made.meta && made.meta.changes > 0)          // \uc0c8\ub85c \uc0dd\uae34 \uc904(tn = \uc9c0\uae08)\uc774 \uc788\ub294 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ud654\uba74\ub9cc \ud55c \ubc88\uc5d0 \uae68\uc6b4\ub2e4(\uac00\uc871\uad6c\uc131\uc6d0\ub9c8\ub2e4 \uc4f0\uae30 1\ubc88\uc529 \ud558\uc9c0 \uc54a\uace0 \ubb38\uc7a5 \ud558\ub098\ub85c)
    await DB.prepare('INSERT INTO rev(cid,n) SELECT DISTINCT cid,1 FROM trips WHERE tn=? AND day=? ON CONFLICT(cid) DO UPDATE SET n=n+1').bind(now, kp.ds).run();
  if (!saOf(env)) return;
  const rows = (await DB.prepare('SELECT t.id id,t.cid cid,t.st st,t.ta ta,t.tc tc,t.pn pn,p.name name,p.hh hh,p.mm mm,l.t lt FROM trips t JOIN places p ON p.id=t.pl LEFT JOIN loc l ON l.cid=t.cid WHERE t.day=? AND ((t.pn&1)=0 OR (t.pn&8)=0) AND (p.hh*60+p.mm)*60000 >= ? AND (p.hh*60+p.mm)*60000 <= ?').bind(kp.ds, now - ds0 - STAY, now - ds0 + LEAD).all()).results || [];
  await inChunks(rows, 20, async (r) => {
    const eta = etaOf(r, now);
    if (r.st === 'due' && !(r.pn & 1) && now >= eta - LEAD && now < eta + STAY && (await once(DB, r.id, 1)))
      await notifyChild(env, DB, r.cid, { k: 'due', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: r.name + '\uc5d0 \uac00\uc57c\ud574\uc694', tag: 'trip' + r.id });
    if ((r.pn & 8) || r.tc || r.ta || now < eta + MISS_AFTER || now > eta + STAY) return;
    if (!r.lt || now - r.lt > LOST_MS) {                               // s589: \uc704\uce58\uac00 \ub04a\uaca8 \uc788\uc73c\uba74 \ub3c4\ucc29\ud588\ub294\uc9c0 \ubaa8\ub974\ub294 \uac83\uc774\uc9c0 \ub3c4\ucc29\ud558\uc9c0 \uc54a\uc740 \uac8c \uc544\ub2c8\ub2e4
      if (!(r.pn & 16) && (await once(DB, r.id, 16))) await notifyParents(env, DB, r.cid, (nm) => ({ k: 'miss', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + r.name + '\uc5d0 \ub3c4\ucc29\ud588\ub294\uc9c0 \ud655\uc778\ud560 \uc218 \uc5c6\uc5b4\uc694 (' + clock(eta) + ' \uc57d\uc18d) \u00b7 ' + (r.lt ? evWhen(r.lt, now) + '\ubd80\ud130 \uc704\uce58\uac00 \ub04a\uacbc\uc5b4\uc694' : '\uc704\uce58\ub97c \ubc1b\uc9c0 \ubabb\ud588\uc5b4\uc694'), tag: 'trip' + r.id }));
      return;
    }
    if (await once(DB, r.id, 8))
      await notifyParents(env, DB, r.cid, (nm) => ({ k: 'miss', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + r.name + '\uc5d0 ' + (r.st === 'go' ? '\uac00\uace0 \uc788\uc5b4\uc694 \u00b7 \uc57d\uc18d \uc2dc\uac01(' + clock(eta) + ')\uc774 \uc9c0\ub0ac\uc5b4\uc694' : '\ub3c4\ucc29\ud558\uc9c0 \uc54a\uc558\uc5b4\uc694 (' + clock(eta) + ' \uc57d\uc18d)'), tag: 'trip' + r.id }));
  });
}

// \u2500\u2500 \uc704\uce58\uc815\ubcf4 \uc554\ud638\ud654 \uc800\uc7a5(s444) \u2500\u2500
// \uc88c\ud45c\uac00 \ub4e4\uc5b4\uac00\ub294 \ubaa8\ub4e0 \uce78(COORD)\uc740 D1 \uc5d0 \uc4f0\uae30 \uc804\uc5d0 AES-256-GCM \uc73c\ub85c \uc554\ud638\ud654\ud558\uace0, \uc77d\uc740 \ub4a4\uc5d0 \ud480\uc5b4\uc11c \uc4f4\ub2e4. \ud0a4\ub294 \uc6cc\ucee4 \ube44\ubc00\uac12 LOC_KEY \uc5d0\uc11c\ub9cc \ub098\uc628\ub2e4(\ucf54\ub4dc \u00b7 D1 \uc5b4\ub514\uc5d0\ub3c4 \uc5c6\ub2e4).
// \ube44\ubc00\uac12\uc774 \uc5c6\uc73c\uba74 \uc608\uc804 \uadf8\ub300\ub85c(\uc554\ud638\ud654\ud558\uc9c0 \uc54a\uace0 \uc77d\uace0 \uc4f4\ub2e4). \uc788\uc73c\uba74 \uc0c8\ub85c \uc4f0\ub294 \uac12\ubd80\ud130 \uc554\ud638\ud654\ud558\uace0, \uc774\ubbf8 \uc313\uc778 \uac12\uc740 1\ubd84 \ud06c\ub860\uc774 \uc870\uae08\uc529 \uc62e\uae34\ub2e4. \uc77d\uc744 \ub54c\ub294 \uc554\ud638\ubb38\uacfc \uc61b \uc22b\uc790\ub97c \ub458 \ub2e4 \ubc1b\ub294\ub2e4.
// \uc554\ud638\ubb38 \ubaa8\uc591: 'e1:' + base64(\ubb34\uc791\uc704 12\ubc14\uc774\ud2b8 + \uc554\ud638\ubb38 + \uc778\uc99d \ud0dc\uadf8). \uac19\uc740 \uc88c\ud45c\ub3c4 \uc4f8 \ub54c\ub9c8\ub2e4 \ub2e4\ub974\uac8c \ubcf4\uc778\ub2e4.
const COORD = new Set(['la', 'lo', 'pla', 'plo', 'dla', 'dlo', 'rsa', 'rso', 'mva', 'mvo', 'ha', 'hb', 'pts', 'dn']);
const TXT = new Set(['pts', 'dn']);      // \uae00\ub85c \ub41c \uce78(\uc9c0\ub09c \uacbd\ub85c \u00b7 \ub3d9\ub124 \uc774\ub984) \u2014 \ub098\uba38\uc9c0\ub294 \uc22b\uc790
const ENC_P = 'e1:';
const LOC_TABLES = { loc: ['la', 'lo', 'pla', 'plo', 'mva', 'mvo', 'ha', 'hb', 'dn'], locs: ['la', 'lo'], trk: ['pts'], stops: ['la', 'lo'], places: ['la', 'lo'], calls: ['la', 'lo'], drafts: ['la', 'lo'], rtst: ['dla', 'dlo', 'rsa', 'rso'], routes: ['pts'] };
let encKeyP = null, encKeySrc = '';
const decCache = new Map();
function encKey(env) {
  const s = env && env.LOC_KEY ? String(env.LOC_KEY) : '';
  if (!s) return null;
  if (!encKeyP || encKeySrc !== s) {
    encKeySrc = s; decCache.clear();
    encKeyP = crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then((h) => crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']));
  }
  return encKeyP;
}
async function encVal(kp, v) {
  if (v === null || v === undefined || v === 0 || v === '') return v;
  if (typeof v === 'string' && v.startsWith(ENC_P)) return v;
  if (typeof v !== 'number' && typeof v !== 'string') return v;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kp, new TextEncoder().encode(String(v))));
  const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12);
  let s = ''; for (let i = 0; i < o.length; i++) s += String.fromCharCode(o[i]);
  return ENC_P + btoa(s);
}
async function decVal(kp, c, k) {
  const hit = decCache.get(c);
  if (hit !== undefined) return hit;
  const bin = atob(c.slice(ENC_P.length)), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const pt = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, await kp, u.slice(12)));
  const r = TXT.has(k) ? pt : +pt;
  if (decCache.size > 8000) decCache.clear();
  decCache.set(c, r);
  return r;
}
async function decRow(kp, row) {
  if (!row || typeof row !== 'object') return row;
  for (const k in row) {
    const v = row[k];
    if (typeof v === 'string' && v.startsWith(ENC_P) && COORD.has(k)) row[k] = await decVal(kp, v, k);
  }
  return row;
}
const coordPosCache = new Map();
/** SQL \ubb38\uc7a5\uc5d0\uc11c '?' \uc790\ub9ac \uac00\uc6b4\ub370 \uc88c\ud45c \uce78\uc5d0 \ub4e4\uc5b4\uac00\ub294 \uac83\uc758 \uc21c\ubc88(0\ubd80\ud130)\uc744 \ucc3e\ub294\ub2e4. INSERT \u2026 VALUES(\u2026) \uc640 SET \uce78=? \ub450 \ubaa8\uc591\uc744 \ubcf8\ub2e4. */
function coordPos(sql) {
  const hit = coordPosCache.get(sql);
  if (hit) return hit;
  const out = [];
  let rest = sql, base = 0;
  const m = /^\s*INSERT\s+(?:OR\s+\w+\s+)?INTO\s+\w+\s*\(([^)]*)\)\s*VALUES\s*\(/i.exec(sql);
  if (m) {
    const cols = m[1].split(',').map((s) => s.trim());
    const toks = [];
    let tok = '', depth = 1, q = false, i = m[0].length;
    for (; i < sql.length; i++) {
      const ch = sql[i];
      if (q) { tok += ch; if (ch === "'") q = false; continue; }
      if (ch === "'") { q = true; tok += ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')') { depth--; if (depth === 0) break; }
      if (ch === ',' && depth === 1) { toks.push(tok.trim()); tok = ''; continue; }
      tok += ch;
    }
    toks.push(tok.trim());
    let n = 0;
    toks.forEach((t, j) => { if (t === '?') { if (COORD.has(cols[j])) out.push(n); n++; } else n += (t.match(/\?/g) || []).length; });
    rest = sql.slice(i + 1); base = n;
  }
  const re = /\b(\w+)\s*=\s*\?/g;
  let mm;
  while ((mm = re.exec(rest))) if (COORD.has(mm[1])) out.push(base + (rest.slice(0, mm.index).match(/\?/g) || []).length);
  if (coordPosCache.size > 400) coordPosCache.clear();
  coordPosCache.set(sql, out);
  return out;
}
/** env.DB \ub97c \uac10\uc2fc\ub2e4 \u2014 \uc4f8 \ub54c \uc88c\ud45c \uce78\uc744 \uc554\ud638\ud654\ud558\uace0 \uc77d\uc744 \ub54c \ud47c\ub2e4. LOC_KEY \uac00 \uc5c6\uc73c\uba74 env.DB \ub97c \uadf8\ub300\ub85c \ub3cc\ub824\uc900\ub2e4. */
function wrapDB(env) {
  const DB = env.DB, kp = encKey(env);
  if (!kp) return DB;
  const mk = (sql, args) => {
    const s = {
      __s: 1,
      bind: (...a) => mk(sql, a),
      real: async () => {
        const pos = coordPos(sql);
        let a = args;
        if (pos.length) { a = args.slice(); for (const p of pos) a[p] = await encVal(kp, a[p]); }
        return DB.prepare(sql).bind(...a);
      },
      first: async (c) => { const r = await decRow(kp, await (await s.real()).first()); return c ? (r ? r[c] : null) : r; },
      all: async () => { const r = await (await s.real()).all(); if (r && r.results) await Promise.all(r.results.map((x) => decRow(kp, x))); return r; },
      run: async () => (await s.real()).run(),
    };
    return s;
  };
  return {
    prepare: (sql) => mk(sql, []),
    batch: async (arr) => {
      const reals = await Promise.all(arr.map((x) => (x && x.__s ? x.real() : x)));
      const rs = await DB.batch(reals);
      for (const r of rs) if (r && r.results) await Promise.all(r.results.map((x) => decRow(kp, x)));
      return rs;
    },
    exec: (q) => DB.exec(q),
  };
}
/** 1\ubd84 \ud06c\ub860: \uc544\uc9c1 \uc554\ud638\ud654\ub418\uc9c0 \uc54a\uc740 \uc61b \uc88c\ud45c\ub97c \ud55c \ubc88\uc5d0 150\ud589\uae4c\uc9c0 \uc62e\uae34\ub2e4(\ub2e4 \uc62e\uae30\uba74 \uc870\ud68c \ud55c \ubc88\uc73c\ub85c \ub05d). \uc77d\uc740 \ub4a4 \uadf8 \uc0ac\uc774 \uac12\uc774 \ubc14\ub00c\uc5c8\uc73c\uba74(\uc870\uac74 \ubd88\uc77c\uce58) \uac74\ub4dc\ub9ac\uc9c0 \uc54a\ub294\ub2e4. */
let encNextAt = 0;
async function encMigrate(env) {
  const kp = encKey(env);
  if (!kp || Date.now() < encNextAt) return;
  const RAW = env.DB;
  let budget = 150;
  for (const t of Object.keys(LOC_TABLES)) {
    if (budget <= 0) break;
    const cols = LOC_TABLES[t];
    const cond = cols.map((c) => (TXT.has(c) ? '(' + c + " IS NOT NULL AND " + c + "<>'' AND " + c + " NOT LIKE 'e1:%')" : '(typeof(' + c + ")IN('real','integer') AND " + c + '<>0)')).join(' OR ');
    const rows = ((await RAW.prepare('SELECT rowid AS rid,' + cols.join(',') + ' FROM ' + t + ' WHERE ' + cond + ' LIMIT ?').bind(budget).all()).results) || [];
    const st = [];
    for (const r of rows) {
      const use = cols.filter((c) => (TXT.has(c) ? typeof r[c] === 'string' && r[c] !== '' && !r[c].startsWith(ENC_P) : typeof r[c] === 'number' && r[c] !== 0));
      if (!use.length) continue;
      const vals = [];
      for (const c of use) vals.push(await encVal(kp, r[c]));
      st.push(RAW.prepare('UPDATE ' + t + ' SET ' + use.map((c) => c + '=?').join(',') + ' WHERE rowid=? AND ' + use[0] + '=?').bind(...vals, r.rid, r[use[0]]));
    }
    for (let i = 0; i < st.length; i += 50) await RAW.batch(st.slice(i, i + 50));
    budget -= rows.length;
  }
  encNextAt = budget === 150 ? Date.now() + 30 * 60000 : 0;      // \uc62e\uae38 \uac8c \uc5c6\uc5c8\uc73c\uba74 30\ubd84 \ub4a4\uc5d0 \ub2e4\uc2dc \uc0b4\ud3b4\ubcf8\ub2e4(\uc870\ud68c 8\ubc88\uc744 \ub9e4\ubd84 \ud558\uc9c0 \uc54a\ub294\ub2e4)
}

let ready = false;
async function addCol(DB, table, col, ddl) {              // \uc61b \ud45c\uc5d0 \uc5f4\uc744 \ud55c \ubc88\ub9cc \ub367\ubd99\uc778\ub2e4
  const cols = (await DB.prepare('PRAGMA table_info(' + table + ')').all()).results || [];
  if (cols.some((c) => c.name === col)) return;
  try { await DB.prepare('ALTER TABLE ' + table + ' ADD COLUMN ' + col + ' ' + ddl).run(); } catch (e) { /* \ub2e4\ub978 \uc694\uccad\uc774 \uba3c\uc800 \ub367\ubd99\uc600\ub2e4 */ }
}
// s424: \uc11c\ubc84\uac00 \uc0c8\ub85c \ub730 \ub54c\ub9c8\ub2e4 \ud45c \u00b7 \uc5f4 \ud655\uc778(\uc57d 70\ubc88)\uc744 \ud558\ub358 \uac83\uc744 '\ubc84\uc804 \ud55c \uc904 \ud655\uc778'\uc73c\ub85c \ubc14\uafe8\ub2e4. \ud45c \u00b7 \uc5f4\uc744 \uace0\uce58\uba74(\uc544\ub798 migrate) SCHEMA_V \ub3c4 \uc62c\ub824\uc57c \uc0c8 \uc11c\ubc84\uac00 \ub2e4\uc2dc \uc900\ube44\ud55c\ub2e4(\uc2dc\ud5d8\uc774 \uc9c0\ucf1c \uc900\ub2e4).
const SCHEMA_V = 's589-1';
async function init(DB) {
  if (ready) return;
  try {
    const m = await DB.prepare("SELECT v FROM meta WHERE k='schema'").first();
    if (m && m.v === SCHEMA_V) { ready = true; return; }
  } catch (e) { /* meta \ud45c\uac00 \uc544\uc9c1 \uc5c6\ub2e4 \u2014 \uc544\ub798\uc5d0\uc11c \ucc98\uc74c\ubd80\ud130 \uc900\ube44 */ }
  await migrate(DB);
  try { await DB.prepare("INSERT INTO meta(k,v) VALUES('schema',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(SCHEMA_V).run(); } catch (e) { /* \ub2e4\uc74c \uc11c\ubc84\uac00 \ub2e4\uc2dc \ud55c \ubc88 \uc900\ube44\ud55c\ub2e4(\uac19\uc740 \uc77c\uc744 \ub418\ud480\uc774\ud560 \ubfd0 \uc548\uc804) */ }
  ready = true;
}
async function migrate(DB) {
  await DB.batch([
    DB.prepare('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, role TEXT NOT NULL, sh TEXT NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS codes(code TEXT PRIMARY KEY, cid TEXT NOT NULL, exp INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS links(cid TEXT NOT NULL, pid TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY(cid, pid))'),
    DB.prepare('CREATE TABLE IF NOT EXISTS loc(cid TEXT PRIMARY KEY, la REAL NOT NULL, lo REAL NOT NULL, acc REAL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, f TEXT NOT NULL, x TEXT NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS chat_c ON chat(cid, t)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS chat_rd(cid TEXT NOT NULL, s TEXT NOT NULL, id INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(cid, s))'),      // \uc77d\uc74c: \uac01\uc790(p \ubd80\ubaa8 \u00b7 c \uac00\uc871\uad6c\uc131\uc6d0)\uac00 \uc5b4\ub514\uae4c\uc9c0 \uc77d\uc5c8\ub098(chat.id)
    DB.prepare('CREATE TABLE IF NOT EXISTS quests(id TEXT PRIMARY KEY, cid TEXT NOT NULL, k TEXT NOT NULL, x TEXT NOT NULL, s INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS quests_c ON quests(cid, t)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS stars(cid TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS rev(cid TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS places(id TEXT PRIMARY KEY, cid TEXT NOT NULL, name TEXT NOT NULL, la REAL NOT NULL, lo REAL NOT NULL, hh INTEGER NOT NULL, mm INTEGER NOT NULL, days INTEGER NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS places_c ON places(cid)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS trips(id TEXT PRIMARY KEY, cid TEXT NOT NULL, pl TEXT NOT NULL, day INTEGER NOT NULL, st TEXT NOT NULL, tn INTEGER NOT NULL DEFAULT 0, tk INTEGER NOT NULL DEFAULT 0, td INTEGER NOT NULL DEFAULT 0, ta INTEGER NOT NULL DEFAULT 0, tc INTEGER NOT NULL DEFAULT 0)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS trips_c ON trips(cid, day)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS cheers(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, x TEXT NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS cheers_c ON cheers(cid, id)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS links_p ON links(pid)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS evs(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, k TEXT NOT NULL, x TEXT NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS evs_c ON evs(cid, id)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS locs(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, la REAL NOT NULL, lo REAL NOT NULL, t INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS locs_c ON locs(cid, id)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS trk(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, t0 INTEGER NOT NULL, t1 INTEGER NOT NULL, pts TEXT NOT NULL)'),      // s587: \uc9c0\ub098\uac04 \uae38 \ubb36\uc74c(1\ubd84\uce58 \ud55c \uc904 \u00b7 \uc88c\ud45c\ub294 \uc554\ud638\ud654)
    DB.prepare('CREATE INDEX IF NOT EXISTS trk_c ON trk(cid, t1)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS routes(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, t0 INTEGER NOT NULL, t1 INTEGER NOT NULL, m INTEGER NOT NULL, sn TEXT NOT NULL DEFAULT \'\', en TEXT NOT NULL DEFAULT \'\', pts TEXT NOT NULL)'),      // \uc9c0\ub09c \uacbd\ub85c(s391): \uac00\uc871\uad6c\uc131\uc6d0\ub2f9 RT_KEEP \uac1c
    DB.prepare('CREATE INDEX IF NOT EXISTS routes_c ON routes(cid, id)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS cst(cid TEXT PRIMARY KEY, sh INTEGER NOT NULL DEFAULT 1, stl INTEGER NOT NULL DEFAULT 0, lb INTEGER NOT NULL DEFAULT 0, wx TEXT NOT NULL DEFAULT \'\')'),      // \uc548\uc804 \uc54c\ub9bc \uc0c1\ud0dc: \uc704\uce58 \uacf5\uc720(1 \ucf2c \u00b7 0 \ub054) \u00b7 \ub04a\uae40 \uc54c\ub9bc\uc744 \ubcf4\ub0c8\ub098 \u00b7 \ubc30\ud130\ub9ac \uc54c\ub9bc \uc2dc\uac01 \u00b7 \ub0a0\uc528 \uc54c\ub9bc\uc744 \ubcf4\ub0b8 \ub0a0
    DB.prepare('CREATE TABLE IF NOT EXISTS wear(cid TEXT PRIMARY KEY, w TEXT NOT NULL, t INTEGER NOT NULL)'),      // s423: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uafb8\ubbfc \uae38\ub3d9\ubb34 \uce5c\uad6c\ub4e4(\uc785\uc740 \ubaa8\uc790 \u00b7 \uc637 \u00b7 \uc18c\uc9c0\ud488 \ubc88\ud638) \u2014 \ubd80\ubaa8 \uc571 \ud648 \uc7a5\uba74\uc774 \uac19\uc740 \ubaa8\uc2b5\uc73c\ub85c \ubcf4\uc778\ub2e4
    DB.prepare('CREATE TABLE IF NOT EXISTS zt(k TEXT PRIMARY KEY, t INTEGER NOT NULL)'),      // \uc7a5\uc18c \ub3c4\ucc29/\ucd9c\ubc1c \uc54c\ub9bc\uc744 \ub9c8\uc9c0\ub9c9\uc73c\ub85c \ubcf4\ub0b8 \uc2dc\uac01(\uac00\uc871\uad6c\uc131\uc6d0:\uc7a5\uc18c:\uc885\ub958 \u2192 5\ubd84\uc5d0 \ud55c \ubc88 \u2014 \uc6cc\ucee4\uac00 \ubc14\ub00c\uc5b4\ub3c4 \uc720\uc9c0)
    DB.prepare('CREATE TABLE IF NOT EXISTS subs(pid TEXT PRIMARY KEY, tk TEXT NOT NULL, st TEXT NOT NULL, exp INTEGER NOT NULL, vt INTEGER NOT NULL, t INTEGER NOT NULL)'),      // \uad6c\ub3c5(s431): \ubd80\ubaa8 \uae30\uae30\ubcc4 \u2014 \uad6c\uae00 \ud655\uc778 \uacb0\uacfc(\uad6c\ub9e4 \ud1a0\ud070 \u00b7 \uc0c1\ud0dc \u00b7 \ub05d\ub098\ub294 \uc2dc\uac01 \u00b7 \ub9c8\uc9c0\ub9c9\uc73c\ub85c \uad6c\uae00\uc5d0 \ubb3c\uc740 \uc2dc\uac01). \uac1c\uc778\uc815\ubcf4 \uc5c6\uc74c
    DB.prepare('CREATE TABLE IF NOT EXISTS mx(d INTEGER NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(d, k))'),      // \uc9c0\ud45c(s431): \ud558\ub8e8 \u00b7 \ud56d\ubaa9\ubcc4 \ud69f\uc218\ub9cc \uc13c\ub2e4 \u2014 \ub204\uad6c\uc778\uc9c0\ub294 \ub0a8\uae30\uc9c0 \uc54a\ub294\ub2e4
    DB.prepare('CREATE TABLE IF NOT EXISTS gd(pid TEXT PRIMARY KEY, v INTEGER NOT NULL, t INTEGER NOT NULL)'),      // \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \ub3d9\uc758(\ubd80\ubaa8 \uae30\uae30\ubcc4 \u00b7 \ubc84\uc804 \u00b7 \uc2dc\uac01) \u2014 \uc774 \ub3d9\uc758\uac00 \uc788\uc5b4\uc57c \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\uac00 \ubcf4\uc778\ub2e4
    DB.prepare('CREATE TABLE IF NOT EXISTS lbs(id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, cid TEXT NOT NULL, pid TEXT NOT NULL, k TEXT NOT NULL)'),      // \uc704\uce58\uc815\ubcf4\ubc95 \uc81c16\uc870 \uc774\uc6a9\u00b7\uc81c\uacf5\uc0ac\uc2e4 \ud655\uc778\uc790\ub8cc: \uc5b8\uc81c \u00b7 \ub204\uac00 \u00b7 \ub204\uad6c\uc758 \uc704\uce58\ub97c \ubc1b\uc558\ub098(\uc88c\ud45c\ub294 \uc5c6\ub2e4) \u00b7 6\uac1c\uc6d4 \ub118\uac8c \ubcf4\uad00
    DB.prepare('CREATE INDEX IF NOT EXISTS lbs_c ON lbs(cid, pid, k, t)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS calls(id TEXT PRIMARY KEY, cid TEXT NOT NULL, k TEXT NOT NULL, t INTEGER NOT NULL, la REAL NOT NULL DEFAULT 0, lo REAL NOT NULL DEFAULT 0, pl TEXT NOT NULL DEFAULT \'\', st INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL DEFAULT 0)'),      // \uae34\uae09 \ud638\ucd9c(sos) \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918(pick) \u00b7 \uc548\uc804\ud558\uac8c \ub3c4\ucc29(arr): st 0 \uc0c8\uac83 \u00b7 1 \ubd80\ubaa8\uac00 \ud655\uc778 \u00b7 2 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ucde8\uc18c \u00b7 3 \ub05d\ub0a8
    DB.prepare('CREATE INDEX IF NOT EXISTS calls_c ON calls(cid, k, t)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS fb(id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, h TEXT NOT NULL, av TEXT NOT NULL DEFAULT \'\', x TEXT NOT NULL)'),      // s588: \uc571\uc5d0\uc11c \ubcf4\ub0b8 \uc758\uacac(h = \ud558\ub8e8 \ubcf4\ub0b8 \uc218\ub97c \uc138\ub294 \ub418\ub3cc\ub9b4 \uc218 \uc5c6\ub294 \ud45c\uc2dc \u2014 \uae30\uae30 \ubc88\ud638\ub294 \ub0a8\uae30\uc9c0 \uc54a\ub294\ub2e4)
    DB.prepare('CREATE TABLE IF NOT EXISTS cons(cid TEXT PRIMARY KEY, v INTEGER NOT NULL, t INTEGER NOT NULL)'),      // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc5d0\uc11c \ubcf4\ud638\uc790 \u00b7 \ubcf8\uc778 \ub3d9\uc758\ub97c \ub9c8\uce5c \uae30\ub85d(\ub3d9\uc758 \uc99d\ube59)
    DB.prepare('CREATE TABLE IF NOT EXISTS stops(id INTEGER PRIMARY KEY AUTOINCREMENT, cid TEXT NOT NULL, la REAL NOT NULL, lo REAL NOT NULL, t INTEGER NOT NULL, d INTEGER NOT NULL)'),      // 30\ubd84 \ub118\uac8c \uba38\ubb38 \uacf3 \uae30\ub85d(\ub0af\uc120 \uacf3 \ud310\uc815\uc6a9 \u00b7 30\uc77c)
    DB.prepare('CREATE INDEX IF NOT EXISTS stops_c ON stops(cid, id)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS rtst(cid TEXT PRIMARY KEY, dla REAL NOT NULL, dlo REAL NOT NULL, dt INTEGER NOT NULL, cl INTEGER NOT NULL DEFAULT 0, rte INTEGER NOT NULL DEFAULT 0, rsa REAL, rso REAL, sn TEXT NOT NULL DEFAULT \'\', en TEXT NOT NULL DEFAULT \'\')'),      // \uc815\uc9c0 \ud310\uc815 \uc0c1\ud0dc
    DB.prepare('CREATE TABLE IF NOT EXISTS drafts(pid TEXT PRIMARY KEY, cid TEXT NOT NULL, pl TEXT NOT NULL DEFAULT \'\', la REAL NOT NULL, lo REAL NOT NULL, name TEXT NOT NULL DEFAULT \'\', hh INTEGER NOT NULL, mm INTEGER NOT NULL, days INTEGER NOT NULL, t INTEGER NOT NULL)'),
  ]);
  await addCol(DB, 'loc', 'bt', 'INTEGER NOT NULL DEFAULT -1'); await addCol(DB, 'lbs', 'src', "TEXT NOT NULL DEFAULT 'g'"); await addCol(DB, 'devices', 'pl', "TEXT NOT NULL DEFAULT 'g'");          // \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0 \ubc30\ud130\ub9ac %(\ubaa8\ub974\uba74 -1)
  await addCol(DB, 'loc', 'ch', 'INTEGER NOT NULL DEFAULT 0');           // \ucda9\uc804 \uc911\uc774\uba74 1
  await addCol(DB, 'rtst', 'od', 'INTEGER NOT NULL DEFAULT 0');            // s453: 30\ubd84 \ub118\uac8c \uba38\ubb3c\ub7ec \ub0af\uc120 \uacf3 \ud310\uc815\uc744 \ub9c8\ucce4\uc73c\uba74 1
  await DB.prepare('UPDATE rtst SET od=1 WHERE cl=1 AND od=0').run();     // s453: \uc774\ubbf8 \ub2eb\ud78c \uc815\uc9c0\ub294 \uc608\uc804 30\ubd84 \uaddc\uce59\uc73c\ub85c \ub0af\uc120 \uacf3 \ud310\uc815\uc744 \ub05d\ub0b8 \uac83 \u2014 \ubc30\ud3ec \uc9c1\ud6c4 \uac19\uc740 \uc54c\ub9bc\uc774 \ud55c \ubc88 \ub354 \ub098\uac00\uc9c0 \uc54a\uac8c
  await addCol(DB, 'drafts', 'q', "TEXT NOT NULL DEFAULT ''");           // \uc7a5\uc18c \ub4f1\ub85d: \ucc3e\uc544 \ubcf8 \uc8fc\uc18c \uae00
  await addCol(DB, 'devices', 'rv', 'INTEGER NOT NULL DEFAULT 0');         // \ubd80\ubaa8\uac00 \uc9c0\ub3c4\uc5d0\uc11c \ubcf4\ub294 \uc9c0\ub09c \uacbd\ub85c \ubc88\ud638(0 = \uc2e4\uc2dc\uac04) \u2014 10\ubd84 \uc9c0\ub098\uba74 \uc2e4\uc2dc\uac04\uc73c\ub85c \ub3cc\uc544\uac04\ub2e4
  await addCol(DB, 'devices', 'rvt', 'INTEGER NOT NULL DEFAULT 0');
  await addCol(DB, 'devices', 'kh', 'INTEGER NOT NULL DEFAULT 0');   // \ubd80\ubaa8: \uc571\uc744 \ucf24 \ub54c \uac00\uc871 \ud654\uba74\uc73c\ub85c \uc2dc\uc791\ud560\uc9c0(1)
  await addCol(DB, 'quests', 'pt', 'INTEGER NOT NULL DEFAULT 1');
  await addCol(DB, 'quests', 'fl', 'INTEGER NOT NULL DEFAULT 0');       // 1 = \uc0c8 \ud750\ub984(\uc2b9\ub099 \u2192 \uc644\ub8cc \u2192 \ud655\uc778) \uc0c1\ud0dc \uac12. 0 \uc774\uba74 \uc61b \uac12\uc774\ub77c \ud55c \ubc88 \uc62e\uae34\ub2e4
  try {                                                                  // \uc61b \uac12 \uc62e\uae30\uae30(\ud55c \ubc88\ub9cc): \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 0 \uc9c4\ud589 \u2192 1 \u00b7 1 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud574\ub0c8\ub2e4\uace0 \uc54c\ub9bc \u2192 2 \u00b7 2 \ud655\uc778 \u2192 3 / \ubd80\ubaa8\ub2d8 \ubbf8\uc158 0 \uc9c4\ud589 \u2192 1 \u00b7 1 \uc644\ub8cc \u2192 3
    await DB.prepare("UPDATE quests SET s=CASE WHEN k='p' THEN (CASE s WHEN 0 THEN 1 ELSE 3 END) ELSE (CASE s WHEN 0 THEN 1 WHEN 1 THEN 2 ELSE 3 END) END, fl=1 WHERE fl=0").run();
  } catch (e) { /* \ub2e4\uc74c\uc5d0 \ub2e4\uc2dc */ }
  await addCol(DB, 'devices', 'ft', "TEXT NOT NULL DEFAULT ''");          // \ud478\uc2dc \ud1a0\ud070(FCM)
  await addCol(DB, 'devices', 'fa', 'INTEGER NOT NULL DEFAULT 0');         // \ud1a0\ud070\uc744 \ubc1b\uc740 \uc2dc\uac01
  await addCol(DB, 'trips', 'pn', 'INTEGER NOT NULL DEFAULT 0');           // \ubcf4\ub0b8 \ud478\uc2dc(1 30\ubd84 \uc804 \u00b7 2 \ucd9c\ubc1c \u00b7 4 \ub3c4\ucc29 \u00b7 8 \ubbf8\ub3c4\ucc29)
  await addCol(DB, 'links', 'nm', "TEXT NOT NULL DEFAULT ''");
  await addCol(DB, 'links', 'pnm', "TEXT NOT NULL DEFAULT ''");          // \ubd80\ubaa8\uac00 \uc815\ud55c \uc790\uae30 \uc774\ub984(\uac00\uc871\uad6c\uc131\uc6d0 \ud654\uba74\uc5d0 \ubcf4\uc778\ub2e4)
  await addCol(DB, 'chat', 'pn', "TEXT NOT NULL DEFAULT ''");            // \ubd80\ubaa8 \uae00\uc744 \uc4f4 \ubd80\ubaa8\uc758 \uc774\ub984
  await addCol(DB, 'loc', 'dn', "TEXT NOT NULL DEFAULT ''");             // \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc54c\ub824 \uc900 \ub3d9\ub124 \uc774\ub984
  try { await DB.prepare("INSERT OR IGNORE INTO meta(k,v) SELECT 'rdpp', CAST(COALESCE(MAX(id),0) AS TEXT) FROM chat").run(); } catch (e) { /* \ub2e4\uc74c \uc11c\ubc84\uac00 \ub2e4\uc2dc \ud55c \ubc88 \uc900\ube44\ud55c\ub2e4 */ }      // \ubd80\ubaa8\ubcc4 \uc77d\uc74c \uae30\ub85d\uc744 \uc2dc\uc791\ud55c \ub54c\uc758 \uac00\uc7a5 \ud070 \uae00 \ubc88\ud638(\uc774 \ubc88\ud638\uae4c\uc9c0\uc758 \uc61b \uae00\uc740 \uc608\uc804 '\ubd80\ubaa8 \ub204\uad6c\ub4e0 \uc77d\uc5c8\uc73c\uba74 \uc77d\uc74c'\uc744 \ub530\ub978\ub2e4)
  await addCol(DB, 'loc', 'mva', 'REAL NOT NULL DEFAULT 0');             // \ub9c8\uc9c0\ub9c9\uc73c\ub85c '\uc774\ub3d9 \uc911' \uc904\uc744 \ub0a8\uae34 \uc790\ub9ac(\uc704\ub3c4 \u00b7 \uacbd\ub3c4 \u00b7 \uc2dc\uac01) \u2014 0 \uc774\uba74 \uc544\uc9c1 \uc5c6\uc74c
  await addCol(DB, 'loc', 'mvo', 'REAL NOT NULL DEFAULT 0');
  await addCol(DB, 'loc', 'mvt', 'INTEGER NOT NULL DEFAULT 0');
  await addCol(DB, 'loc', 'ap', "TEXT NOT NULL DEFAULT ''");             // \uc9c0\uae08 50m \uc548(\ub3c4\ucc29)\uc73c\ub85c \ubcf8 \ub4f1\ub85d \uc7a5\uc18c(\uc5c6\uc73c\uba74 \ube48 \uae00) \u2014 80m \ub118\uac8c \ubc97\uc5b4\ub098\uc57c \ube44\uc6cc\uc9c4\ub2e4
  await addCol(DB, 'loc', 'hp', "TEXT NOT NULL DEFAULT ''");             // \uc9c0\uae08 150m \uc548\uc5d0 \uc788\ub294 \ub4f1\ub85d \uc7a5\uc18c(\uc5c6\uc73c\uba74 \ube48 \uae00)
  await addCol(DB, 'loc', 'pla', 'REAL');
  await addCol(DB, 'loc', 'plo', 'REAL');
  await addCol(DB, 'loc', 'plt', 'INTEGER NOT NULL DEFAULT 0');
  await addCol(DB, 'loc', 'hd', 'INTEGER NOT NULL DEFAULT -1');           // \uac00\ub294 \ubc29\ud5a5(\ub3c4 \u00b7 \ubd81\ucabd 0 \u00b7 \uc2dc\uacc4 \ubc29\ud5a5, \ubaa8\ub974\uba74 -1) \u2014 \ubc14\ub85c \uc55e \ubcf4\uace0\uc5d0\uc11c 6m \ub118\uac8c \uc6c0\uc9c1\uc600\uc744 \ub54c\ub9cc \uc0c8\ub85c \uacc4\uc0b0
  await addCol(DB, 'loc', 'hdt', 'INTEGER NOT NULL DEFAULT 0');           // \ubc29\ud5a5\uc744 \uacc4\uc0b0\ud55c \uc2dc\uac01
  await addCol(DB, 'loc', 'mt', 'INTEGER NOT NULL DEFAULT 0');            // \ub9c8\uc9c0\ub9c9\uc73c\ub85c '\uc6c0\uc9c1\uc774\ub294 \uc911'(\uc5f0\uc18d \ubcf4\uace0 \uc0ac\uc774 6m \ub118\uac8c)\uc774\ub77c \ubcf8 \uc2dc\uac01
  await addCol(DB, 'loc', 'ha', 'REAL NOT NULL DEFAULT 0');                // \uc6c0\uc9c1\uc784 \ud310\ub2e8 \uae30\uc900\uc810(\uc704\ub3c4 \u00b7 \uacbd\ub3c4 \u00b7 \uc2dc\uac01) \u2014 \uc774 \uc810\uc5d0\uc11c 8m \ub118\uac8c \ubc97\uc5b4\ub098\uba74 '\uc6c0\uc9c1\uc774\ub294 \uc911'\uc774\uace0 \uac00\ub294 \ubc29\ud5a5\uc744 \uc0c8\ub85c \uacc4\uc0b0\ud55c\ub2e4
  await addCol(DB, 'loc', 'hb', 'REAL NOT NULL DEFAULT 0');
  await addCol(DB, 'loc', 'hat', 'INTEGER NOT NULL DEFAULT 0');
  await addCol(DB, 'devices', 'fo', 'INTEGER NOT NULL DEFAULT 0');         // s589: \ubd80\ubaa8 \ud3f0\uc758 \uc54c\ub9bc\uc774 \uaebc\uc838 \uc788\ub2e4(1) \u2014 \ud1a0\ud070\uc740 \uc788\uc5b4\ub3c4 \uc54c\ub9bc\uc774 \ub728\uc9c0 \uc54a\ub294\ub2e4. \uc571\uc774 \uc54c\ub824 \uc900\ub2e4(\ubaa8\ub974\uba74 0)
  await addCol(DB, 'rtst', 'late', 'INTEGER NOT NULL DEFAULT 0');          // s589: \ub04a\uacbc\ub358 \ub3d9\uc548\uc758 \uae38\uc774 \ub2a6\uac8c \uc624\ub294 \uc911(\uadf8 \uae38\uc758 \uccab \uc2dc\uac01) \u2014 \ub2e4 \uc624\uba74 \ub3c4\ucc29 \u00b7 \uc9c0\ub09c \uacbd\ub85c\ub97c \ub4a4\ub2a6\uac8c\ub77c\ub3c4 \uc815\ub9ac\ud55c\ub2e4
  await addCol(DB, 'rtst', 'rtu', 'INTEGER NOT NULL DEFAULT 0');           // s589: \uc5ec\uae30\uae4c\uc9c0\uc758 \uae38\uc740 \uc774\ubbf8 \uc9c0\ub09c \uacbd\ub85c\ub85c \uc815\ub9ac\ud588\ub2e4(\uc2dc\uac01)
  await DB.prepare('DELETE FROM trk WHERE id NOT IN (SELECT MIN(id) FROM trk GROUP BY cid,t0)').run();      // s589: \uac19\uc740 \ubb36\uc74c\uc774 \ub3d9\uc2dc\uc5d0 \ub450 \ubc88 \uc640\ub3c4 \ud55c \ubc88\ub9cc
  await DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS trk_c0 ON trk(cid,t0)').run();
  await DB.prepare("DELETE FROM trips WHERE id LIKE '%.0'").run();         // s589: \ud06c\ub860\uc774 '\u2026:20261231.0' \uc774\ub77c\ub294 \ubc88\ud638\ub85c \ud558\ub098 \ub354 \ub9cc\ub4e4\ub358 \uc624\ub298 \uc77c\uc815(D1 \uc740 \uc22b\uc790\ub97c \uc2e4\uc218\ub85c \ubc1b\ub294\ub2e4)
  await addCol(DB, 'calls', 'rn', 'INTEGER NOT NULL DEFAULT 0');            // s588: \ud655\uc778\ud558\uc9c0 \uc54a\uc740 \uae34\uae09 \ud638\ucd9c\uc744 \ub2e4\uc2dc \uc6b8\ub9b0 \ud69f\uc218
  await addCol(DB, 'cst', 'why', "TEXT NOT NULL DEFAULT ''");             // s588: \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc758 \uc704\uce58 \uc0c1\ud0dc(\ube48 \uae00 = \uad1c\ucc2e\uc74c \u00b7 no \uad8c\ud55c \uaebc\uc9d0 \u00b7 crs \ub300\ub7b5\ub9cc \u00b7 bg \uc571\uc744 \uc4f8 \ub54c\ub9cc \u00b7 gps \ud3f0 \uc704\uce58 \uaebc\uc9d0)
  await addCol(DB, 'cst', 'whyt', 'INTEGER NOT NULL DEFAULT 0');           // \uadf8 \uc0c1\ud0dc\ub97c \ubc1b\uc740 \uc2dc\uac01 \u2014 \uadf8 \ub4a4\uc5d0 \uc704\uce58\uac00 \ub2e4\uc2dc \uc654\uc73c\uba74 \uc61b \uae4c\ub2ed\uc740 \ubcf4\uc774\uc9c0 \uc54a\ub294\ub2e4
  await addCol(DB, 'devices', 'wt', 'INTEGER NOT NULL DEFAULT 0');        // \ubd80\ubaa8\uac00 \uac00\uc871 \ud654\uba74(\ud5c8\ube0c)\uc744 \ub9c8\uc9c0\ub9c9\uc73c\ub85c \ubcf4\uace0 \uc788\ub358 \uc2dc\uac01 \u2014 \uc2e4\uc2dc\uac04(\ubcf4\ub294 \uc911) \ud310\ub2e8
  await addCol(DB, 'devices', 'ws', 'INTEGER NOT NULL DEFAULT 0');        // \uc774\ubc88\uc5d0 \uc774\uc5b4\uc11c \ubcf4\uae30 \uc2dc\uc791\ud55c \uc2dc\uac01
  await addCol(DB, 'devices', 'ls', 'INTEGER NOT NULL DEFAULT 0');        // s542: \ub9c8\uc9c0\ub9c9\uc73c\ub85c \uc11c\ubc84\uc5d0 \uc628 \uc2dc\uac01(\ud558\ub8e8\uc5d0 \ud55c \ubc88\ub9cc \uc801\ub294\ub2e4) \u2014 \uc624\ub798 \uc548 \uc4f4 \uae30\uae30\uc758 \uc5f0\uacb0 \uc815\ub9ac
  await DB.prepare('UPDATE devices SET ls=MAX(t,wt,fa,COALESCE((SELECT t FROM loc WHERE loc.cid=devices.id),0)) WHERE ls=0').run();      // \ucc98\uc74c \ud55c \ubc88: \uc774\ubbf8 \uc544\ub294 \ub9c8\uc9c0\ub9c9 \ud754\uc801(\ub4f1\ub85d \u00b7 \ud5c8\ube0c \ubcf4\uae30 \u00b7 \ud1a0\ud070 \u00b7 \ub9c8\uc9c0\ub9c9 \uc704\uce58)\uc73c\ub85c \ucc44\uc6b4\ub2e4
}

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(s);
const okSec = (s) => typeof s === 'string' && s.length >= 16 && s.length <= 128;
const txt = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, MAX_TXT) : '');
const rid = () => [...crypto.getRandomValues(new Uint8Array(9))].map((x) => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
// \ubbf8\uc158 \uc0c1\ud0dc(s): 0 \ub300\uae30(\ubc1b\ub294 \ucabd\uc774 \uc2b9\ub099\ud558\uae38 \uae30\ub2e4\ub9bc) \u00b7 1 \uc2b9\ub099(\uc9c4\ud589 \uc911) \u00b7 2 \uc644\ub8cc \ubcf4\uace0(\ud55c \ucabd\uc774 \ud588\ub2e4\uace0 \ub20c\ub800\uace0 \ubcf4\ub0b8 \ucabd\uc758 \ud655\uc778\uc744 \uae30\ub2e4\ub9bc) \u00b7 3 \uc885\ub8cc(\uc644\ub8cc) \u00b7 4 \uac70\uc808
//   \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158(k='c', \ubd80\ubaa8 \u2192 \uac00\uc871\uad6c\uc131\uc6d0): \ubd80\ubaa8\uac00 \ubcf4\ub0c4 \u2192 \uac00\uc871\uad6c\uc131\uc6d0 \uc2b9\ub099/\uac70\uc808 \u2192 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc644\ub8cc \u2192 \ubd80\ubaa8\uac00 \ud655\uc778(\uc774\ub54c \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \ud3ec\uc778\ud2b8 pt \uc9c0\uae09)
//   \ubd80\ubaa8\ub2d8 \ubbf8\uc158(k='p', \uac00\uc871\uad6c\uc131\uc6d0 \u2192 \ubd80\ubaa8): \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubcf4\ub0c4(\ud3ec\uc778\ud2b8 SEND_COST \ud544\uc694) \u2192 \ubd80\ubaa8 \uc2b9\ub099(\uc774\ub54c \uac00\uc871\uad6c\uc131\uc6d0 \ud3ec\uc778\ud2b8 SEND_COST \ucc28\uac10)/\uac70\uc808 \u2192 \ubd80\ubaa8\uac00 \uc644\ub8cc \u2192 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778
const SEND_COST = 50;
const QS_WAIT = 0, QS_ON = 1, QS_REP = 2, QS_DONE = 3, QS_NO = 4;
const pts = (v) => { const n = Math.round(Number(v)); return n >= 1 && n <= MAX_PT ? n : 1; };
const pad2 = (n) => String(n).padStart(2, '0');

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc2dc\uac01 \u00b7 \uac70\ub9ac \u00b7 \ub9d0\ud22c \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function kstParts(t) {
  const d = new Date(t + KST), y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return { ds: y * 10000 + mo * 100 + dd, wd: (d.getUTCDay() + 6) % 7, h: d.getUTCHours(), mi: d.getUTCMinutes(), mo, d: dd };
}
const dayStart = (t) => Math.floor((t + KST) / DAY) * DAY - KST;
const etaOf = (pl, now) => dayStart(now) + (pl.hh * 60 + pl.mm) * 60000;
const hmTxt = (h, m) => h + '\uc2dc' + (m ? ' ' + m + '\ubd84' : '');
const clock = (t) => { const p = kstParts(t); return pad2(p.h) + ':' + pad2(p.mi); };
function hav(a, b, c, d) {
  const R = 6371000, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
  const s = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
const fmtDist = (m) => (m < 1000 ? Math.max(10, Math.round(m / 10) * 10) + 'm' : (m / 1000).toFixed(1) + 'km');
// \uc5ed \uc8fc\ubcc0 \ud45c\uc2dc: \uc5ed \uc88c\ud45c\ud45c(\uc774\ub984,\uc704\ub3c4,\uacbd\ub3c4;\u2026) \u2014 \uac00\uc7a5 \uac00\uae4c\uc6b4 \uc5ed\uc774 STN_NEAR_M \uc548\uc77c \ub54c\ub9cc '(00\uc5ed \uc8fc\ubcc0 00m)' \ub97c \ubd99\uc778\ub2e4
const STN_NEAR_M = 500;
const STN_TXT = '\uc218\uc6d0,37.26616,126.99982;\uc624\ubaa9\ucc9c,37.24301,126.96363;\uc778\ud558\ub300,37.44819,126.64983;\uc601\ub4f1\ud3ec\uad6c\uccad,37.52421,126.89502;\uc601\ub4f1\ud3ec\uc2dc\uc7a5,37.52276,126.90514;\uc0ac\ub2f9,37.47656,126.98175;\ub0a8\ud0dc\ub839,37.46434,126.98908;\ubc31\ub9c8,37.65835,126.79440;\uc911\ub791,37.59495,127.07615;\uc0c1\ubd09,37.59567,127.08571;\uc11c\uc6b8\uc232,37.54365,127.04469;\uc555\uad6c\uc815\ub85c\ub370\uc624,37.52739,127.04055;\uac15\ub0a8\uad6c\uccad,37.51718,127.04122;\uc120\uc815\ub989,37.51028,127.04376;\uac00\ucc9c\ub300,37.44878,127.12668;\uc5b4\ucc9c,37.25008,126.90881;\ud569\uc815,37.54903,126.91355;\uc624\uae08,37.50223,127.12770;\uc9c4\uc811,37.72047,127.20317;\ub0a8\uc601,37.54060,126.97117;\uc6a9\uc0b0,37.52989,126.96478;\ub178\ub7c9\uc9c4,37.51407,126.94167;\ub300\ubc29,37.51339,126.92641;\ub9dd\uc6b0,37.59999,127.09203;\uc2e0\ub0b4,37.61257,127.10433;\uac08\ub9e4,37.63414,127.11480;\ubcc4\ub0b4,37.64252,127.12730;\ud1f4\uacc4\uc6d0,37.64832,127.14386;\uc0ac\ub989,37.65114,127.17684;\uae08\uace1,37.63700,127.21600;\uad74\ubd09\uc0b0,37.83209,127.55773;\ub3d9\ub300\ubb38\uc5ed\uc0ac\ubb38\ud654\uacf5\uc6d0,37.56468,127.00533;\uc624\ub0a8,37.70541,127.19164;\uc601\ub4f1\ud3ec,37.51576,126.90741;\uc2e0\ub3c4\ub9bc,37.50881,126.89122;\uc751\ubd09,37.55043,127.03482;\uc655\uc2ed\ub9ac,37.56197,127.03726;\uae40\uc720\uc815,37.81847,127.71430;\ub0a8\ucd98\ucc9c,37.86407,127.72376;\ucd98\ucc9c,37.88439,127.71660;\ubd09\uba85,36.80158,127.13632;\uc30d\uc6a9,36.79375,127.12136;\uc544\uc0b0,36.79219,127.10438;\ud0d5\uc815,36.78827,127.08445;\ubc30\ubc29,36.77754,127.05275;\uc2e0\ub2f9,37.56617,127.01616;\ubcc4\ub0b4\ubcc4\uac00\ub78c,37.66783,127.11617;\ubd88\uc554\uc0b0,37.67009,127.07900;\uccad\ub7c9\ub9ac,37.58015,127.04506;\uc678\ub300\uc55e,37.59616,127.06357;\uc2e0\uc774\ubb38,37.60183,127.06735;\uc628\uc591\uc628\ucc9c,36.78042,127.00371;\uc2e0\ucc3d,36.76921,126.95013;\uc120\ubc14\uc704,37.45185,127.00216;\uacbd\ub9c8\uacf5\uc6d0,37.44399,127.00790;\ub300\uacf5\uc6d0,37.43572,127.00647;\uacfc\ucc9c,37.43281,126.99640;\uc57c\ubaa9,37.26121,126.88403;\uc0ac\ub9ac,37.29081,126.85717;\ud0dc\ud3c9,37.43984,127.12775;\uc778\ucc9c\ub17c\ud604,37.40064,126.72249;\uc5ec\uc758\ub3c4,37.52158,126.92432;\ub9c8\ud3ec,37.53972,126.94604;\uc11d\ub0a8,37.50621,126.67621;\uc0c1\uc655\uc2ed\ub9ac,37.56450,127.02887;\uc0c1\uacc4,37.66058,127.07320;\uc11d\uacc4,37.61494,127.06592;\uad11\uc6b4\ub300,37.62357,127.06181;\ud68c\uae30,37.58960,127.05794;\uc6d4\uacc4,37.63311,127.05884;\uc815\ubd80\uacfc\ucc9c\uccad\uc0ac,37.42645,126.98980;\ucd08\uc6d4,37.37339,127.30000;\uc2e0\ub454\ub3c4\uc608\ucd0c,37.31550,127.40525;\uc5ec\uc8fc,37.28288,127.62857;\uac00\uc0b0\ub514\uc9c0\ud138\ub2e8\uc9c0,37.48038,126.88270;\uae08\ucc9c\uad6c\uccad,37.45576,126.89434;\ud638\uad6c\ud3ec,37.40162,126.70868;\ub179\ucc9c,37.64460,127.05141;\ud55c\ud2f0,37.49621,127.05288;\uc11d\uc218,37.43516,126.90223;\uad00\uc545,37.41958,126.90848;\uae30\ud765,37.27566,127.11594;\uc0c1\uac08,37.26180,127.10872;\uccad\uba85,37.25948,127.07895;\uc601\ud1b5,37.25152,127.07134;\uacf5\ub355,37.54359,126.95166;\uc560\uc624\uac1c,37.55359,126.95673;\ucda9\uc815\ub85c,37.56006,126.96278;\uc11c\ub300\ubb38,37.56581,126.96664;\uad11\ud654\ubb38,37.57055,126.97657;\uccad\uad6c,37.56022,127.01378;\ud55c\uc591\ub300,37.55658,127.04350;\ub178\uc6d0,37.65448,127.06055;\ucc3d\ub3d9,37.65299,127.04675;\uc30d\ubb38,37.64827,127.03438;\uc218\uc720,37.63713,127.02473;\ub3c4\uace1,37.49113,127.05569;\uad6c\ub8e1,37.48698,127.05950;\uac1c\ud3ec\ub3d9,37.48911,127.06603;\ub300\ubaa8\uc0b0\uc785\uad6c,37.49135,127.07270;\uc218\uc11c,37.48751,127.10132;\ubcf5\uc815,37.47102,127.12675;\ub9dd\ud3ec,37.24579,127.05737;\uc548\uc591,37.40193,126.92265;\ub9e4\uad50,37.26550,127.01566;\uc6d0\uc778\uc7ac,37.41236,126.68789;\uc5f0\uc218,37.41777,126.67899;\uc1a1\ub3c4,37.42971,126.65449;\uc22d\uc758,37.46089,126.63804;\uc778\ucc9c,37.47636,126.61694;\ud68c\ub8e1,37.72404,127.04732;\uc758\uc815\ubd80,37.73873,127.04589;\uac00\ub2a5,37.74836,127.04425;\ub179\uc591,37.75942,127.04227;\uc591\uc8fc,37.77428,127.04472;\ub355\uacc4,37.81876,127.05668;\ub355\uc815,37.84322,127.06151;\ubcf4\uc0b0,37.91427,127.05713;\ub69d\uc12c,37.54718,127.04741;\ubbf8\uc544,37.62644,127.02615;\ubbf8\uc544\uc0ac\uac70\ub9ac,37.61328,127.03008;\uae38\uc74c,37.60409,127.02535;\uc2e0\uae38,37.51763,126.91489;\uace1\uc0b0,37.64573,126.80188;\ud48d\uc0b0,37.67217,126.78636;\uc77c\uc0b0,37.68223,126.76952;\uba85\ud559,37.38444,126.93558;\uad70\ud3ec,37.35373,126.94852;\uace0\uc0c9,37.24983,126.98059;\uc2e0\uae38\uc628\ucc9c,37.33821,126.76584;\ub3c4\ub18d,37.60876,127.16111;\ub0a8\ub3d9\uc778\ub354\uc2a4\ud30c\ud06c,37.40767,126.69561;\uc2e0\uae08\ud638,37.55450,127.02040;\ub9c8\uc7a5,37.56607,127.04292;\ub2f5\uc2ed\ub9ac,37.56683,127.05266;\uc591\uc815,37.59920,127.18830;\ub355\uc18c,37.58689,127.20883;\ub3c4\uc2ec,37.57963,127.22280;\ud314\ub2f9,37.54732,127.24390;\uc6b4\uae38\uc0b0,37.55466,127.31009;\uc2e0\uc6d0,37.52592,127.37274;\uc11c\uc6b8,37.55325,126.96977;\uc2e0\ucd0c,37.55515,126.93689;\ud6a8\ucc3d\uacf5\uc6d0\uc55e,37.53928,126.96135;\uc11c\uac15\ub300,37.55213,126.93539;\ud64d\ub300\uc785\uad6c,37.55675,126.92364;\uac00\uc88c,37.56861,126.91484;\ub514\uc9c0\ud138\ubbf8\ub514\uc5b4\uc2dc\ud2f0,37.57700,126.89864;\uc218\uc0c9,37.58085,126.89568;\ud55c\uad6d\ud56d\uacf5\ub300,37.60310,126.86829;\uac15\ub9e4,37.61240,126.84454;\ud589\uc2e0,37.61212,126.83406;\uc911\uc559,37.31570,126.83870;\uc7a5\ud55c\ud3c9,37.56144,127.06460;\uc0bc\uac01\uc9c0,37.53556,126.97400;\ub2a5\uace1,37.61874,126.82089;\uad70\uc790,37.55715,127.07948;\uc544\ucc28\uc0b0,37.55201,127.08961;\uc131\uc218,37.54463,127.05598;\uc131\uc2e0\uc5ec\ub300\uc785\uad6c,37.59278,127.01734;\ud55c\uc131\ub300\uc785\uad6c,37.58838,127.00675;\ud61c\ud654,37.58212,127.00176;\ub3d9\ub300\ubb38,37.57084,127.00940;\ucda9\ubb34\ub85c,37.56130,126.99547;\uba85\ub3d9,37.56106,126.98827;\ud68c\ud604,37.55970,126.97956;\uc219\ub300\uc785\uad6c,37.54512,126.97195;\uc8fc\uc5fd,37.67014,126.76123;\ub300\ud654,37.67588,126.74776;\uac74\ub300\uc785\uad6c,37.54088,127.07110;\ubd88\uad11,37.61092,126.92950;\ub179\ubc88,37.60088,126.93576;\uacbd\ubcf5\uad81,37.57584,126.97358;\uc885\ub85c3\uac00,37.57255,126.99045;\uc744\uc9c0\ub85c3\uac00,37.56630,126.99262;\ub3d9\ub300\uc785\uad6c,37.55816,127.00527;\uc774\ucd0c,37.52253,126.97335;\uc11c\ube59\uace0,37.51961,126.98836;\ud55c\ub0a8,37.52936,127.00898;\uc625\uc218,37.54165,127.01730;\uc591\uc6d0,37.60660,127.10880;\uad6c\ub9ac,37.60326,127.14337;\uc11c\uad6c\uccad,37.54384,126.67679;\uad50\ub300,37.49306,127.01380;\uc11c\ucd08,37.49191,127.00795;\ubc29\ubc30,37.48147,126.99763;\ub099\uc131\ub300,37.47693,126.96378;\uc11c\uc6b8\ub300\uc785\uad6c,37.48123,126.95274;\ubd09\ucc9c,37.48242,126.94190;\uc2e0\ub9bc,37.48422,126.92957;\uc2e0\ub300\ubc29,37.48753,126.91328;\uad6c\ub85c\ub514\uc9c0\ud138\ub2e8\uc9c0,37.48501,126.90263;\ub300\ub9bc,37.49298,126.89700;\ubb38\ub798,37.51799,126.89477;\ub2f9\uc0b0,37.53388,126.90201;\uc744\uc9c0\ub85c\uc785\uad6c,37.56600,126.98257;\uc744\uc9c0\ub85c4\uac00,37.56658,126.99813;\uad6c\uc758,37.53686,127.08502;\uac15\ubcc0,37.53516,127.09468;\uc7a0\uc2e4\ub098\ub8e8,37.52069,127.10384;\uc7a0\uc2e4,37.51465,127.10427;\uc7a0\uc2e4\uc0c8\ub0b4,37.52073,127.10374;\uc885\ud569\uc6b4\ub3d9\uc7a5,37.51101,127.07364;\uc0bc\uc131,37.50883,127.06320;\uc120\ub989,37.50426,127.04817;\uc5ed\uc0bc,37.50066,127.03643;\uac15\ub0a8,37.49796,127.02754;\ud654\uc11c,37.28399,126.98958;\uad11\ub098\ub8e8,37.54530,127.10348;\ucc9c\ud638,37.53792,127.12318;\uae38\ub3d9,37.53802,127.14008;\uad7d\uc740\ub2e4\ub9ac,37.54544,127.14284;\uba85\uc77c,37.55132,127.14400;\uace0\ub355,37.55500,127.15421;\uc0c1\uc77c\ub3d9,37.55671,127.16638;\ub454\ucd0c\ub3d9,37.52779,127.13622;\uc62c\ub9bc\ud53d\uacf5\uc6d0,37.51622,127.13096;\ubc29\uc774,37.50875,127.12605;\uac1c\ub871,37.49810,127.13482;\uac70\uc5ec,37.49321,127.14398;\ub9c8\ucc9c,37.49497,127.15278;\uac15\uc77c,37.55752,127.17602;\ud558\ub0a8\uac80\ub2e8\uc0b0,37.53973,127.22343;\uc751\uc554,37.59859,126.91558;\ub3c5\ubc14\uc704,37.61841,126.93304;\uc0c8\uc808,37.59115,126.91361;\uc99d\uc0b0,37.58399,126.90978;\uc6d4\ub4dc\ucef5\uacbd\uae30\uc7a5,37.56944,126.89908;\ub9dd\uc6d0,37.55603,126.91013;\uc0c1\uc218,37.54770,126.92292;\uad11\ud765\ucc3d,37.54746,126.93197;\ub179\uc0ac\ud3c9,37.53469,126.98665;\uc774\ud0dc\uc6d0,37.53448,126.99437;\ud55c\uac15\uc9c4,37.53956,127.00173;\ubc84\ud2f0\uace0\uac1c,37.54793,127.00695;\ub300\uace1,37.63163,126.81103;\ubc31\uc591\ub9ac,37.83088,127.58908;\uc131\ub0a8,37.39471,127.11949;\uad6c\ub85c,37.50318,126.88204;\ub3d9\ub450\ucc9c\uc911\uc559,37.90182,127.05653;\ub3d9\ub450\ucc9c,37.92757,127.05482;\uc18c\uc694\uc0b0,37.94861,127.06101;\uccad\uc0b0,37.99514,127.07410;\uc804\uace1,38.02404,127.07191;\uc5f0\ucc9c,38.10048,127.07368;\uc6d0\ud765,37.65071,126.87324;\uc0bc\uc1a1,37.65310,126.89556;\ubaa9\ub3d9,37.52609,126.86430;\uc624\ubaa9\uad50,37.52456,126.87505;\uc591\ud3c9,37.52561,126.88618;\uace0\ub824\ub300,37.59034,127.03626;\uc6d4\uace1,37.60192,127.04149;\ud0dc\ub989\uc785\uad6c,37.61732,127.07474;\uc7a5\uc554,37.70015,127.05313;\ub3c4\ubd09\uc0b0,37.68913,127.04655;\uc218\ub77d\uc0b0,37.67780,127.05531;\ub9c8\ub4e4,37.66499,127.05770;\ud558\uacc4,37.63636,127.06800;\uacf5\ub989,37.62564,127.07297;\uba39\uace8,37.61064,127.07772;\uc911\ud654,37.60260,127.07925;\uba74\ubaa9,37.58867,127.08750;\uc0ac\uac00\uc815,37.58091,127.08850;\uc6a9\ub9c8\uc0b0,37.57375,127.08680;\uc911\uace1,37.56588,127.08429;\uc5b4\ub9b0\uc774\ub300\uacf5\uc6d0,37.54796,127.07465;\uc790\uc591,37.53156,127.06671;\uccad\ub2f4,37.51910,127.05185;\ud559\ub3d9,37.51426,127.03174;\ub17c\ud604,37.51111,127.02138;\ub0a8\uc131,37.48469,126.97111;\uc22d\uc2e4\ub300\uc785\uad6c,37.49626,126.95365;\uc0c1\ub3c4,37.50279,126.94795;\uc7a5\uc2b9\ubc30\uae30,37.50485,126.93903;\ucca0\uc0b0,37.47616,126.86822;\uad11\uba85\uc0ac\uac70\ub9ac,37.47927,126.85485;\ucc9c\uc655,37.48670,126.83868;\uc628\uc218,37.49206,126.82329;\uc7a5\uc790\ud638\uc218\uacf5\uc6d0,37.58722,127.13793;\uc11d\ucd0c,37.50540,127.10699;\ub2ec\uc6d4,37.37999,126.74543;\uc6d4\uacf6,37.39189,126.74274;\uc18c\ub798\ud3ec\uad6c,37.40096,126.73353;\ubbf8\uc0ac,37.56329,127.19295;\ud558\ub0a8\ud48d\uc0b0,37.55220,127.20390;\ud558\ub0a8\uc2dc\uccad,37.54172,127.20690;\uac00\ub77d\uc2dc\uc7a5,37.49300,127.11828;\uc7a5\uc9c0,37.47861,127.12623;\uc0b0\uc131,37.45689,127.14993;\ub0a8\ud55c\uc0b0\uc131\uc785\uad6c,37.45157,127.15985;\ub2e8\ub300\uc624\uac70\ub9ac,37.44506,127.15673;\uc2e0\ud765,37.44095,127.14759;\uc218\uc9c4,37.43758,127.14094;\ubaa8\ub780,37.43389,127.12992;\ub0a8\uc704\ub840,37.46284,127.13905;\uac80\ub2e8\ud638\uc218\uacf5\uc6d0,37.60250,126.68806;\uc2e0\uac80\ub2e8\uc911\uc559,37.60260,126.69861;\uc544\ub77c,37.59412,126.71301;\uacc4\uc591,37.57177,126.73632;\uade4\ud604,37.56636,126.74250;\ubc15\ucd0c,37.55353,126.74495;\uc2e0\ud3ec,37.46844,126.62451;\uc5ec\uc758\ub098\ub8e8,37.52714,126.93281;\ud654\ub791\ub300,37.61988,127.08411;\ubd09\ud654\uc0b0,37.61729,127.09137;\uc784\ud559,37.54506,126.73864;\ubd80\ud3c9\uad6c\uccad,37.50752,126.72136;\ubd80\ud3c9\uc2dc\uc7a5,37.49849,126.72228;\ub3d9\uc218,37.48541,126.71846;\ubd80\ud3c9\uc0bc\uac70\ub9ac,37.47827,126.71049;\uc778\ucc9c\uc2dc\uccad,37.45761,126.70222;\uc608\uc220\ud68c\uad00,37.44933,126.70099;\uc778\ucc9c\ud130\ubbf8\ub110,37.44192,126.69973;\ubb38\ud559\uacbd\uae30\uc7a5,37.43496,126.69837;\uc2e0\uc5f0\uc218,37.41803,126.69385;\ub3d9\ucd98,37.40468,126.68084;\ub3d9\ub9c9,37.39817,126.67356;\ucea0\ud37c\uc2a4\ud0c0\uc6b4,37.38821,126.66199;\ud14c\ud06c\ub178\ud30c\ud06c,37.38231,126.65636;\uc9c0\uc2dd\uc815\ubcf4\ub2e8\uc9c0,37.37802,126.64541;\uad6d\uc81c\uc5c5\ubb34\uc9c0\uad6c,37.40042,126.63011;\uc1a1\ub3c4\ub2ec\ube5b\ucd95\uc81c\uacf5\uc6d0,37.40687,126.62605;\ub9c8\uc804,37.59776,126.66720;\uc644\uc815,37.59287,126.67296;\ub3c5\uc815,37.58493,126.67598;\uac80\uc554,37.56916,126.67354;\uc57d\uc218,37.55409,127.01024;\uae08\ud638,37.54827,127.01578;\uc9c4\uc704,37.10977,127.06234;\uc131\ud658,36.91578,127.12701;\uc9c1\uc0b0,36.87092,127.14377;\ub450\uc815,36.83379,127.14890;\ucc9c\uc548,36.81024,127.14642;\uace0\uc794,37.31682,126.82309;\ucd08\uc9c0,37.32058,126.80615;\uc548\uc0b0,37.32701,126.78875;\uc218\ub9ac\uc0b0,37.35030,126.92554;\uc624\uc774\ub3c4,37.36177,126.73844;\uac1c\ubd09,37.49470,126.85850;\uc624\ub958\ub3d9,37.49440,126.84455;\ubd80\ud3c9,37.48946,126.72458;\uac80\ubc14\uc704,37.56109,126.67753;\uc544\uc2dc\uc544\ub4dc\uacbd\uae30\uc7a5,37.55137,126.67708;\uac00\uc815,37.52481,126.67539;\uc8fc\uc548,37.46504,126.68070;\uc81c\ubb3c\ud3ec,37.46681,126.65717;\ub3d9\uc778\ucc9c,37.47541,126.63260;\uad6c\uc77c,37.49597,126.86920;\uc18c\uc0ac,37.48275,126.79506;\ubd80\uac1c,37.48848,126.74055;\uac04\uc11d,37.46469,126.69341;\ub3c4\uc6d0,37.46860,126.64282;\uad6c\uc131,37.29901,127.10566;\ud654\uace1,37.54158,126.84044;\ud589\ub2f9,37.55730,127.02948;\uac00\uc815\uc911\uc559\uc2dc\uc7a5,37.51751,126.67678;\ubc31\uc6b4,37.48330,126.70718;\ub3d9\uc554,37.47084,126.70302;\uc11c\ubd80\uc5ec\uc131\ud68c\uad00,37.50030,126.67588;\uc778\ucc9c\uac00\uc88c,37.48996,126.67528;\uc6b4\uc5f0,37.43953,126.75961;\uae4c\uce58\uc6b8,37.50624,126.81095;\uc555\uad6c\uc815,37.52617,127.02850;\uc2e0\uc0ac,37.51644,127.02025;\uc911\ub3d9,37.48666,126.76447;\ub3c4\ud654,37.46615,126.66846;\ud55c\ub300\uc55e,37.30969,126.85366;\uc815\uc655,37.35182,126.74284;\uc5f0\uc2e0\ub0b4,37.61860,126.92052;\uad6c\uc0b0,37.61122,126.91725;\ubd80\ucc9c\uc885\ud569\uc6b4\ub3d9\uc7a5,37.50538,126.79735;\ucd98\uc758,37.50365,126.78707;\ubd80\ucc9c\uc2dc\uccad,37.50461,126.76356;\uc0c1\ub3d9,37.50577,126.75308;\uc0bc\uc0b0\uccb4\uc721\uad00,37.50643,126.74208;\uad74\ud3ec\ucc9c,37.50695,126.73148;\uc0b0\uace1,37.50855,126.70351;\uac1c\ud654,37.57859,126.79783;\uae40\ud3ec\uacf5\ud56d,37.56217,126.80127;\uacf5\ud56d\uc2dc\uc7a5,37.56373,126.81068;\uc2e0\ubc29\ud654,37.56750,126.81667;\uc120\uc720\ub3c4,37.53778,126.89389;\uad6d\ud68c\uc758\uc0ac\ub2f9,37.52810,126.91787;\uc0db\uac15,37.51730,126.92840;\uc2e0\ub17c\ud604,37.50444,127.02442;\uc5b8\uc8fc,37.50729,127.03387;\uc0bc\uc131\uc911\uc559,37.51301,127.05328;\ubd09\uc740\uc0ac,37.51422,127.06024;\uc0bc\uc804,37.50453,127.08721;\uc11d\ucd0c\uace0\ubd84,37.50244,127.09661;\ub454\ucd0c\uc624\ub95c,37.51934,127.13862;\uc911\uc559\ubcf4\ud6c8\ubcd1\uc6d0,37.52881,127.14849;\ub9c8\uace1\ub098\ub8e8,37.56582,126.82764;\uccad\ub77c\uad6d\uc81c\ub3c4\uc2dc,37.55651,126.62472;\uc6b4\uc11c,37.49285,126.49366;\uacf5\ud56d\ud654\ubb3c\uccad\uc0ac,37.45903,126.47743;\uc7a0\uc6d0,37.51299,127.01161;\uace0\uc18d\ud130\ubbf8\ub110,37.50339,127.00505;\uc2e0\uc815,37.52500,126.85618;\ud654\uc815,37.63420,126.83260;\uc815\ubc1c\uc0b0,37.65971,126.77325;\uc6d0\uc885,37.52406,126.80484;\ub9c8\uace1,37.56218,126.82693;\ubc1c\uc0b0,37.56218,126.82693;\uc6b0\uc7a5\uc0b0,37.54886,126.83633;\uae4c\uce58\uc0b0,37.53181,126.84671;\uae08\ub989,37.75129,126.76540;\uae08\ucd0c,37.76611,126.77451;\ud30c\uc8fc,37.81539,126.79243;\ubb38\uc0b0,37.85457,126.78753;\uc784\uc9c4\uac15,37.88836,126.74678;\uc6b4\ucc9c,37.87940,126.77050;\ub0a8\ubd80\ud130\ubbf8\ub110,37.48494,127.01629;\ud0c4\ud604,37.69411,126.76108;\uc57c\ub2f9,37.71275,126.76153;\uc6b4\uc815,37.72544,126.76708;\uc1a1\ud30c,37.49978,127.11212;\ubb38\uc815,37.48593,127.12247;\ub178\ub4e4,37.51273,126.95310;\ud751\uc11d,37.50889,126.96361;\ub3d9\uc791,37.50357,126.98017;\uc591\uc7ac,37.48466,127.03513;\ub9e4\ubd09,37.48711,127.04691;\ub3c5\uc0b0,37.46599,126.88951;\uc138\ub958,37.24410,127.01377;\ubcd1\uc810,37.20682,127.03327;\uc138\ub9c8,37.18729,127.04328;\uc624\uc0b0\ub300,37.16940,127.06308;\uc624\uc0b0,37.14547,127.06671;\uc1a1\ud0c4,37.07538,127.05440;\uc11c\uc815\ub9ac,37.05646,127.05284;\ud3c9\ud0dd\uc9c0\uc81c,37.01882,127.07027;\ud3c9\ud0dd,36.99056,127.08550;\uc778\ucc9c\uacf5\ud56d1\ud130\ubbf8\ub110,37.44761,126.45234;\uc778\ucc9c\uacf5\ud56d2\ud130\ubbf8\ub110,37.46866,126.43341;\uc601\uc885,37.51210,126.52425;\uad11\uba85,37.41600,126.88452;\uc0b0\ubcf8,37.35802,126.93297;\ub300\uc57c\ubbf8,37.32830,126.91716;\ubc18\uc6d4,37.31224,126.90368;\uc0c1\ub85d\uc218,37.30284,126.86653;\ub3d9\ubb18\uc55e,37.57227,127.01567;\ub300\uce58,37.49460,127.06345;\ub2f9\uc815,37.34338,126.94839;\uc11c\ub3d9\ud0c4,37.19568,127.05189;\uc11d\ucc9c\uc0ac\uac70\ub9ac,37.45693,126.71038;\ubaa8\ub798\ub0b4\uc2dc\uc7a5,37.45584,126.71958;\ub9cc\uc218,37.45496,126.73176;\ub0a8\ub3d9\uad6c\uccad,37.44818,126.73658;\uc778\ucc9c\ub300\uacf5\uc6d0,37.44848,126.75305;\uc5ed\uace1,37.48514,126.81162;\ubd80\ucc9c,37.48407,126.78278;\uc1a1\ub0b4,37.48763,126.75305;\ucc3d\uc2e0,37.57977,127.01525;\ubcf4\ubb38,37.58529,127.01938;\uc548\uc554,37.58626,127.02903;\uac00\uc7ac\uc6b8,37.48415,126.68388;\uc8fc\uc548\uad6d\uac00\uc0b0\ub2e8,37.47360,126.68110;\uc591\uc218,37.54600,127.32895;\uad6d\uc218,37.51617,127.39940;\uc544\uc2e0,37.51395,127.44324;\uc624\ube48,37.50606,127.47405;\uc6d0\ub355,37.46858,127.54747;\uc57c\ud0d1,37.41132,127.12866;\uc11c\ud604,37.38493,127.12325;\uc218\ub0b4,37.37844,127.11422;\uc815\uc790,37.36750,127.10849;\ubbf8\uae08,37.35058,127.10880;\uc624\ub9ac,37.33983,127.10899;\uc774\ub9e4,37.39474,127.12705;\ubcf4\uc815,37.31274,127.10822;\uc2e0\uac08,37.28613,127.11131;\ud559\uc5ec\uc6b8,37.49676,127.07054;\ub0a8\uad6c\ub85c,37.48618,126.88737;\uc591\ucc9c\ud5a5\uad50,37.56833,126.84139;\uac00\uc591,37.56111,126.85508;\uc99d\ubbf8,37.55785,126.86107;\ub4f1\ucd0c,37.55111,126.86472;\uc5fc\ucc3d,37.54694,126.87472;\uc2e0\ubaa9\ub3d9,37.54417,126.88306;\uc6a9\ubb38,37.48240,127.59490;\uc9c0\ud3c9,37.47650,127.62968;\ub9e4\ud0c4\uad8c\uc120,37.25246,127.04082;\uc218\uc6d0\uc2dc\uccad,37.26194,127.03074;\ubc18\ud3ec,37.50817,127.01172;\ud3c9\ub0b4\ud638\ud3c9,37.65323,127.24445;\ucc9c\ub9c8\uc0b0,37.65899,127.28573;\ub9c8\uc11d,37.65233,127.31171;\ub300\uc131\ub9ac,37.68391,127.37917;\uccad\ud3c9,37.73548,127.42654;\uc0c1\ucc9c,37.77031,127.45420;\uac00\ud3c9,37.81452,127.51069;\ubc31\uc11d,37.64297,126.78811;\ub9c8\ub450,37.65219,126.77764;\ub300\uccad,37.49361,127.07953;\uc77c\uc6d0,37.48389,127.08416;\uacbd\ucc30\ubcd1\uc6d0,37.49575,127.12420;\uc774\ub300,37.55673,126.94590;\uc544\ud604,37.55741,126.95608;\uc6a9\ub2f5,37.56641,126.97786;\uc2e0\ub2f5,37.56147,127.05635;\uc2e0\uc124\ub3d9,37.57465,127.02516;\ub3c4\ub9bc\ucc9c,37.51476,126.88259;\uc591\ucc9c\uad6c\uccad,37.51219,126.86519;\uc2e0\uc815\ub124\uac70\ub9ac,37.52022,126.85285;\uc6a9\ub450,37.57401,127.03811;\uc9c0\ucd95,37.64828,126.91255;\uad6c\ud30c\ubc1c,37.63661,126.91883;\ud64d\uc81c,37.58885,126.94409;\ubb34\uc545\uc7ac,37.58266,126.95013;\ub3c5\ub9bd\ubb38,37.57453,126.95790;\uc548\uad6d,37.57656,126.98547;\uc2e0\uc6a9\uc0b0,37.52919,126.96858;\ucd1d\uc2e0\ub300\uc785\uad6c,37.48526,126.98177;\uc778\ub355\uc6d0,37.40190,126.97672;\ud3c9\ucd0c,37.39435,126.96388;\ubc94\uacc4,37.38978,126.95075;\uae08\uc815,37.37196,126.94341;\uacbd\uae30\uad11\uc8fc,37.39897,127.25320;\uace4\uc9c0\uc554,37.35052,127.34619;\uc774\ucc9c,37.26422,127.44213;\ubd80\ubc1c,37.26041,127.49030;\uc138\uc885\ub300\uc655\ub989,37.29364,127.57076;\ubc29\ud654,37.57767,126.81282;\uac04\uc11d\uc624\uac70\ub9ac,37.46692,126.70786;\uc120\ud559,37.42699,126.69887;\uc1a1\ud30c\ub098\ub8e8,37.51055,127.11245;\ud55c\uc131\ubc31\uc81c,37.51637,127.11621;\uccad\uacc4\uc0b0\uc785\uad6c,37.44871,127.05434;\uac15\ucd0c,37.80573,127.63405;\uc0c1\uc6d4\uace1,37.60639,127.04851;\ub3cc\uacf6\uc774,37.61052,127.05642;\uad6c\ubc18\ud3ec,37.50139,126.98722;\uc2e0\ubc18\ud3ec,37.50350,126.99604;\uc0ac\ud3c9,37.50416,127.01522;\uc758\uc655,37.32065,126.94810;\uc131\uade0\uad00\ub300,37.30034,126.97086;\ubc29\ud559,37.66747,127.04430;\ub3c4\ubd09,37.67944,127.04552;\ub9dd\uc6d4\uc0ac,37.71050,127.04736;\ub0b4\ubc29,37.48764,126.99354;\uc774\uc218,37.48526,126.98177;\uc2e0\ub300\ubc29\uc0bc\uac70\ub9ac,37.49972,126.92822;\ubcf4\ub77c\ub9e4,37.49992,126.92011;\uc2e0\ud48d,37.50011,126.90981;\uc6d4\ub871,37.79620,126.79257;\uc1a1\uc815,37.56141,126.81205;\uc554\uc0ac\uc5ed\uc0ac\uacf5\uc6d0,37.55717,127.13756;\uc554\uc0ac,37.55013,127.12752;\uac15\ub3d9\uad6c\uccad,37.53035,127.12046;\ubabd\ucd0c\ud1a0\uc131,37.51769,127.11274;\uc591\uc7ac\uc2dc\ubbfc\uc758\uc232,37.47096,127.03842;\uc0bc\ub3d9,37.40873,127.20345;\uac1c\ud654\uc0b0,37.57246,126.80684;\ud310\uad50,37.39502,127.11121;\uae40\ub7c9\uc7a5,37.23732,127.19861;\uc6a9\uc778\uc911\uc559\uc2dc\uc7a5,37.23791,127.20905;\uace0\uc9c4,37.24464,127.21418;\ubcf4\ud3c9,37.25896,127.21848;\ub454\uc804,37.26721,127.21364;\uc804\ub300.\uc5d0\ubc84\ub79c\ub4dc,37.28534,127.21956;\ubc1c\uace1,37.72698,127.05289;\ubc94\uace8,37.72873,127.04372;\ud654\uacc4,37.63428,127.01750;\ub9c8\ud3ec\uad6c\uccad,37.56354,126.90333;\uc2dc\ubbfc\uacf5\uc6d0,37.45834,126.68101;\uc11d\ubc14\uc704\uc2dc\uc7a5,37.45766,126.69239;\ub2e4\uc0b0,37.62437,127.14980;\ub3d9\uad6c\ub989,37.61056,127.13506;\ub3d9\ucc9c,37.33800,127.11600;\uc218\uc9c0\uad6c\uccad,37.32250,127.09478;\uc131\ubcf5,37.31374,127.08058;\uc0c1\ud604,37.29809,127.06948;\uad11\uad50\uc911\uc559,37.28845,127.05161;\uc11c\uc6b8\uc9c0\ubc29\ubcd1\ubb34\uccad,37.50605,126.92278;\ubcf4\ub77c\ub9e4\uacf5\uc6d0,37.49522,126.91826;\ubcf4\ub77c\ub9e4\ubcd1\uc6d0,37.49296,126.92389;\ub2f9\uace1,37.49004,126.92757;\uc6d0\ub2f9,37.65310,126.84289;\uac15\ub3d9,37.53581,127.13249;\uc8fd\uc804,37.32470,127.10740;\ub300\ud765,37.54773,126.94221;\uacc4\uc0b0,37.54324,126.72844;\uacbd\uc778\uad50\ub300\uc785\uad6c,37.53827,126.72260;\uc791\uc804,37.53027,126.72255;\uac08\uc0b0,37.51712,126.72157;\uc9c0\ud589,37.89236,127.05573;\uc5ed\ucd0c,37.60605,126.92276;\uc911\uacc4,37.64505,127.06408;\uc778\ucc9c\ub300\uc785\uad6c,37.38624,126.63935;\uc13c\ud2b8\ub7f4\ud30c\ud06c,37.39283,126.63500;\uc655\uae38,37.59502,126.64228;\uac80\ub2e8\uc0ac\uac70\ub9ac,37.60169,126.65654;\uc2e0\uc911\ub3d9,37.50308,126.77616;\uac80\ub2e8\uc624\ub958,37.59502,126.62801;\uacbd\uc804\ucca0\uc758\uc815\ubd80,37.73730,127.04332;\uc758\uc815\ubd80\uc2dc\uccad,37.73925,127.03485;\uc758\uc815\ubd80\uc911\uc559,37.74372,127.04963;\ub3d9\uc624,37.74519,127.05703;\uc0c8\ub9d0,37.74890,127.06387;\uacbd\uae30\ub3c4\uccad\ubd81\ubd80\uccad\uc0ac,37.75073,127.07148;\ud6a8\uc790,37.75399,127.07731;\uace4\uc81c,37.75054,127.08387;\uc5b4\ub8e1,37.74272,127.08521;\uc1a1\uc0b0,37.73717,127.08728;\ud0d1\uc11d,37.73355,127.08891;\ubd81\ud55c\uc0b0\uc6b0\uc774,37.66284,127.01272;\uc194\ubc2d\uacf5\uc6d0,37.65607,127.01326;4.19\ubbfc\uc8fc\ubb18\uc9c0,37.64954,127.01371;\uac00\uc624\ub9ac,37.64162,127.01681;\uc0bc\uc591,37.62706,127.01817;\uc0bc\uc591\uc0ac\uac70\ub9ac,37.62144,127.02049;\uc194\uc0d8,37.62037,127.01357;\ubd81\ud55c\uc0b0\ubcf4\uad6d\ubb38,37.61233,127.00816;\uc815\ub989,37.60278,127.01345;\uc11c\uc6d0,37.47827,126.93323;\uc11c\uc6b8\ub300\ubca4\ucc98\ud0c0\uc6b4,37.47204,126.93398;\uad00\uc545\uc0b0,37.46917,126.94495;\uac15\ub0a8\ub300,37.27017,127.12607;\uc9c0\uc11d,37.26974,127.13633;\uc5b4\uc815,37.27495,127.14375;\ub3d9\ubc31,37.26930,127.15200;\ucd08\ub2f9,37.26081,127.15947;\uc0bc\uac00,37.24206,127.16818;\uc2dc\uccad.\uc6a9\uc778\ub300,37.23915,127.17841;\uba85\uc9c0\ub300,37.23808,127.19029;\uad11\uad50,37.30174,127.04486;\uc18c\uc0c8\uc6b8,37.46851,126.79723;\uc2dc\ud765\ub300\uc57c,37.45048,126.79314;\uc2e0\ucc9c,37.43912,126.78683;\uc2e0\ud604,37.40914,126.78788;\uc2dc\ud765\uc2dc\uccad,37.38141,126.80595;\uc2dc\ud765\ub2a5\uace1,37.36999,126.80859;\ub2ec\ubbf8,37.34900,126.80932;\uc120\ubd80,37.33459,126.81000;\uc2dc\uc6b0,37.31310,126.79550;\uc6d0\uc2dc,37.30265,126.78679;\uc591\ucd0c,37.64164,126.61469;\uad6c\ub798,37.64535,126.62850;\ub9c8\uc0b0,37.64061,126.64394;\uc7a5\uae30,37.64403,126.66900;\uc6b4\uc591,37.65386,126.68383;\uac78\ud3ec\ubd81\ubcc0,37.63164,126.70575;\uc0ac\uc6b0,37.62036,126.71972;\ud48d\ubb34,37.61233,126.73258;\uace0\ucd0c,37.59850,126.77150;\uc6b4\uc815\uc911\uc559,37.72544,126.76708;\ud0a8\ud14d\uc2a4,37.66532,126.74843;\ub3d9\ud0c4,37.20034,127.09569;\uc2dc\uccad,37.56353,126.97527;\uc885\uac01,37.57020,126.98312;\uc885\ub85c5\uac00,37.57097,127.00190;\uc81c\uae30\ub3d9,37.57812,127.03490;\ud765\uc120,37.74323,127.03718;\ub2e4\ub300\ud3ec\ud574\uc218\uc695\uc7a5,35.04867,128.96410;\ub2e4\ub300\ud3ec\ud56d,35.05782,128.97130;\ub0ab\uac1c,35.06526,128.97987;\uc2e0\uc7a5\ub9bc,35.07443,128.97704;\uc7a5\ub9bc,35.08109,128.97750;\ub3d9\ub9e4,35.08990,128.97420;\uc2e0\ud3c9,35.09518,128.96056;\ud558\ub2e8,35.10618,128.96680;\ub2f9\ub9ac,35.10353,128.97385;\uc0ac\ud558,35.09985,128.98310;\uad34\uc815,35.09982,128.99214;\ub300\ud2f0,35.10313,128.99994;\uc11c\ub300\uc2e0,35.11094,129.01218;\ub3d9\ub300\uc2e0,35.11045,129.01768;\ud1a0\uc131,35.10073,129.01978;\uc790\uac08\uce58,35.09737,129.02667;\ub0a8\ud3ec,35.09795,129.03487;\ubd80\uc0b0,35.11522,129.03970;\ucd08\ub7c9,35.12117,129.04304;\ubd80\uc0b0\uc9c4,35.12779,129.04789;\uc88c\ucc9c,35.13436,129.05445;\ubc94\uc77c,35.14095,129.05935;\ubc94\ub0b4\uace8,35.14740,129.05926;\uc11c\uba74,35.15828,129.05956;\ubd80\uc804,35.16259,129.06295;\uc5f0\uc0b0,35.18617,129.08153;\ub3d9\ub798,35.20564,129.07851;\uba85\ub95c,35.21255,129.07966;\uc628\ucc9c\uc7a5,35.22025,129.08644;\ubd80\uc0b0\ub300,35.22961,129.08936;\uc7a5\uc804,35.23809,129.08811;\uad6c\uc11c,35.24741,129.09133;\ub450\uc2e4,35.25696,129.09139;\ub0a8\uc0b0,35.26540,129.09250;\ubc94\uc5b4\uc0ac,35.27311,129.09268;\ub178\ud3ec,35.28469,129.09497;\uc7a5\uc0b0,35.16991,129.17699;\ud574\uc6b4\ub300,35.16367,129.15891;\ubca1\uc2a4\ucf54,35.16884,129.13893;\uc13c\ud140\uc2dc\ud2f0,35.16883,129.13174;\ubbfc\ub77d,35.16723,129.12191;\uc218\uc601,35.16523,129.11471;\uad11\uc548,35.15792,129.11317;\uae08\ub828\uc0b0,35.14977,129.11096;\ub0a8\ucc9c,35.14214,129.10798;\uacbd\uc131\ub300\u00b7\ubd80\uacbd\ub300,35.13759,129.10055;\ub300\uc5f0,35.13515,129.09216;\ubabb\uace8,35.13473,129.08442;\uc9c0\uac8c\uace8,35.13557,129.07437;\ubb38\ud604,35.13915,129.06740;\uad6d\uc81c\uae08\uc735\uc13c\ud130\u00b7\ubd80\uc0b0\uc740\ud589,35.14582,129.06676;\uc804\ud3ec,35.15310,129.06537;\ubd80\uc554,35.15744,129.05018;\uac00\uc57c,35.15588,129.04282;\ub3d9\uc758\ub300,35.15399,129.03275;\uac1c\uae08,35.15328,129.02053;\ub0c9\uc815,35.15125,129.01226;\uc8fc\ub840,35.15051,129.00308;\uac10\uc804,35.15553,128.99115;\uc0ac\uc0c1,35.16236,128.98462;\ub355\ud3ec,35.17375,128.98396;\ubaa8\ub355,35.18037,128.98562;\ubaa8\ub77c,35.18966,128.98865;\uad6c\ub0a8,35.19680,128.99493;\uad6c\uba85,35.20252,128.99932;\ub355\ucc9c,35.21022,129.00567;\uc218\uc815,35.22336,129.00920;\ud654\uba85,35.23628,129.01392;\uc728\ub9ac,35.24671,129.01292;\ub3d9\uc6d0,35.25866,129.01239;\ud638\ud3ec,35.28041,129.01710;\ubd80\uc0b0\ub300\uc591\uc0b0\ucea0\ud37c\uc2a4,35.31696,129.01394;\ub0a8\uc591\uc0b0,35.32536,129.01946;\uc591\uc0b0,35.33873,129.02639;\ub9dd\ubbf8,35.17153,129.10823;\ubc30\uc0b0,35.17350,129.09550;\ubb3c\ub9cc\uace8,35.17681,129.08575;\uac70\uc81c,35.18859,129.07394;\uc0ac\uc9c1,35.19900,129.06500;\ubbf8\ub0a8,35.20550,129.06806;\ub9cc\ub355,35.21300,129.03653;\ub0a8\uc0b0\uc815,35.21334,129.02393;\uc219\ub4f1,35.21197,129.01275;\uad6c\ud3ec,35.20670,128.99637;\uac15\uc11c\uad6c\uccad,35.21125,128.98176;\uccb4\uc721\uacf5\uc6d0,35.21258,128.96965;\ub300\uc800,35.21339,128.96105;\uc218\uc548,35.20183,129.08381;\ub099\ubbfc,35.20025,129.09077;\ucda9\ub82c\uc0ac,35.19986,129.09764;\uba85\uc7a5,35.20514,129.10152;\uc11c\ub3d9,35.21333,129.10768;\uae08\uc0ac,35.21583,129.11515;\ubc18\uc5ec\ub18d\uc0b0\ubb3c\uc2dc\uc7a5,35.21778,129.12406;\uc11d\ub300,35.21811,129.13718;\uc601\uc0b0\ub300,35.22578,129.14615;\uc717\ubc18\uc1a1,35.23251,129.15402;\uc548\ud3c9,35.23736,129.17182;\uc124\ud654\uba85\uace1,35.79862,128.48939;\ud654\uc6d0,35.80435,128.50041;\uc9c4\ucc9c,35.81381,128.52237;\uc6d4\ubc30,35.81612,128.53012;\uc0c1\uc778,35.81886,128.53756;\uc6d4\ucd0c,35.82370,128.54547;\uc1a1\ud604,35.83109,128.55176;\uc11c\ubd80\uc815\ub958\uc7a5,35.83734,128.55707;\ub300\uba85,35.83929,128.56528;\uc548\uc9c0\ub791,35.83920,128.57400;\ud604\ucda9\ub85c,35.84072,128.58085;\uc601\ub300\ubcd1\uc6d0,35.84425,128.58824;\uba85\ub355,35.85738,128.59088;\ubc18\uc6d4\ub2f9,35.86389,128.59331;\uc911\uc559\ub85c,35.87087,128.59389;\ub300\uad6c,35.87638,128.59692;\uce60\uc131\uc2dc\uc7a5,35.87616,128.60488;\ub3d9\ub300\uad6c,35.87763,128.62715;\ub3d9\uad6c\uccad,35.88448,128.63229;\uc544\uc591\uad50,35.88721,128.63957;\ub3d9\ucd0c,35.88604,128.65045;\ud574\uc548,35.88376,128.65908;\ubc29\ucd0c,35.87993,128.66977;\uc6a9\uacc4,35.87626,128.68141;\uc728\ud558,35.86975,128.69278;\uc2e0\uae30,35.86676,128.70172;\ubc18\uc57c\uc6d4,35.86595,128.71366;\uac01\uc0b0,35.86785,128.72384;\uc548\uc2ec,35.87120,128.73380;\ub300\uad6c\ud55c\uc758\ub300\ubcd1\uc6d0,35.87171,128.75082;\ubd80\ud638,35.90028,128.80311;\ud558\uc591,35.90943,128.81754;\ubb38\uc591,35.86414,128.43700;\ub2e4\uc0ac,35.86495,128.45829;\ub300\uc2e4,35.85733,128.46563;\uac15\ucc3d,35.85311,128.47900;\uacc4\uba85\ub300,35.85146,128.49197;\uc131\uc11c\uc0b0\uc5c5\ub2e8\uc9c0,35.85182,128.50717;\uc774\uace1,35.85062,128.51577;\uac10\uc0bc,35.85433,128.54790;\ub450\ub958,35.85724,128.55551;\ub0b4\ub2f9,35.86019,128.56459;\ubc18\uace0\uac1c,35.86230,128.57282;\uccad\ub77c\uc5b8\ub355,35.86500,128.58232;\uacbd\ub300\ubcd1\uc6d0,35.86310,128.60316;\ub300\uad6c\uc740\ud589,35.85987,128.61398;\ubc94\uc5b4,35.85910,128.62570;\uc218\uc131\uad6c\uccad,35.85874,128.63595;\ub9cc\ucd0c,35.85884,128.64495;\ub2f4\ud2f0,35.85484,128.65415;\uc5f0\ud638,35.84650,128.67185;\uc218\uc131\uc54c\ud30c\uc2dc\ud2f0,35.84272,128.67999;\uace0\uc0b0,35.84296,128.69335;\uc2e0\ub9e4,35.84080,128.70500;\uc0ac\uc6d4,35.83707,128.71517;\uc815\ud3c9,35.83407,128.72869;\uc784\ub2f9,35.83413,128.74108;\uc601\ub0a8\ub300,35.83637,128.75297;\uce60\uace1\uacbd\ub300\ubcd1\uc6d0,35.95839,128.55989;\ud559\uc815,35.95155,128.55919;\ud314\uac70,35.94405,128.55834;\uce60\uace1\uc6b4\uc554,35.93145,128.55453;\uad6c\uc554,35.92574,128.55034;\ud0dc\uc804,35.91962,128.54739;\ub9e4\ucc9c,35.91265,128.54340;\ub9e4\ucc9c\uc2dc\uc7a5,35.90443,128.54576;\ud314\ub2ec,35.89777,128.54680;\uacf5\ub2e8,35.89200,128.55360;\ub9cc\ud3c9,35.88989,128.56100;\ud314\ub2ec\uc2dc\uc7a5,35.88883,128.56787;\uc6d0\ub300,35.88789,128.57439;\ubd81\uad6c\uccad,35.88381,128.58145;\ub2ec\uc131\uacf5\uc6d0,35.87573,128.58212;\uc11c\ubb38\uc2dc\uc7a5,35.86966,128.58224;\uac74\ub4e4\ubc14\uc704,35.85538,128.59969;\ub300\ubd09\uad50,35.85500,128.60637;\uc218\uc131\uc2dc\uc7a5,35.85432,128.61603;\uc218\uc131\uad6c\ubbfc\uc6b4\ub3d9\uc7a5,35.85241,128.62512;\uc5b4\ub9b0\uc774\uc138\uc0c1,35.84517,128.62447;\ud669\uae08,35.83908,128.62392;\uc218\uc131\ubabb,35.83136,128.62322;\uc9c0\uc0b0,35.82515,128.63195;\ubc94\ubb3c,35.82084,128.64011;\uc6a9\uc9c0,35.81827,128.64654;\ub179\ub3d9,35.10703,126.93393;\uc18c\ud0dc,35.12411,126.93201;\ud559\ub3d9\uc99d\uc2ec\uc0ac\uc785\uad6c,35.13302,126.92838;\ub0a8\uad11\uc8fc,35.13898,126.92318;\ubb38\ud654\uc804\ub2f9,35.14661,126.92005;\uae08\ub0a8\ub85c4\uac00,35.15098,126.91445;\uae08\ub0a8\ub85c5\uac00,35.15366,126.91003;\uc591\ub3d9\uc2dc\uc7a5,35.15418,126.90109;\ub3cc\uace0\uac1c,35.15205,126.89564;\ub18d\uc131,35.15336,126.88397;\uc30d\ucd0c,35.15179,126.86952;\uc0c1\ubb34,35.14678,126.84864;\uae40\ub300\uc911\ucee8\ubca4\uc158\uc13c\ud130,35.14321,126.84144;\uacf5\ud56d,35.14418,126.81153;\uc1a1\uc815\uacf5\uc6d0,35.14357,126.79924;\uad11\uc8fc\uc1a1\uc815,35.13753,126.79149;\ub3c4\uc0b0,35.13171,126.78794;\ud3c9\ub3d9,35.12470,126.76959;\ud310\uc554,36.31690,127.45826;\ub300\ub3d9,36.32953,127.44285;\ub300\uc804,36.33158,127.43312;\uc911\uad6c\uccad,36.32483,127.41963;\uc11c\ub300\uc804\ub124\uac70\ub9ac,36.32242,127.41252;\uc624\ub8e1,36.32858,127.40505;\ud0c4\ubc29,36.34544,127.38460;\uc815\ubd80\uccad\uc0ac,36.35766,127.38105;\uac08\ub9c8,36.35752,127.37263;\uc6d4\ud3c9,36.35827,127.36438;\uac11\ucc9c,36.35458,127.35447;\uc720\uc131\uc628\ucc9c,36.35369,127.34152;\ud604\ucda9\uc6d0,36.35902,127.32152;\ub178\uc740,36.37415,127.31784;\uc9c0\uc871,36.38411,127.31950;\ubc18\uc11d,36.39213,127.31458';
let STN_LIST = null;
function nearStn(la, lo) {
  if (!STN_LIST) STN_LIST = STN_TXT.split(';').map((r) => { const q = r.split(','); return { n: q[0], la: +q[1], lo: +q[2] }; }).filter((x) => x.n && x.la && x.lo);
  let best = null, bd = 1e9;
  for (const x of STN_LIST) {
    if (Math.abs(x.la - la) > 0.01 || Math.abs(x.lo - lo) > 0.013) continue;
    const d = hav(la, lo, x.la, x.lo);
    if (d < bd) { bd = d; best = x; }
  }
  return best && bd <= STN_NEAR_M ? { n: best.n.replace(/\uc5ed$/, ''), m: bd } : null;
}
const dongOf = (dn) => { const w = String(dn || '').trim().split(/\s+/); return w[w.length - 1] || ''; };
function locHead(nm, loc, now) {                                // '\ucb48\ub974 \uc704\uce58: \ub300\ub355\ub3d9 (11\uc6d403\uc77c23\uc2dc12\ubd84 \uae30\uc900) (\uc1a1\ub3c4\uc5ed \uc8fc\ubcc0 120m)' \u2014 \uc5ed \uc8fc\ubcc0\uc774 \uc544\ub2c8\uba74 \ub4a4 \uad04\ud638 \uc5c6\uc774
  const dong = dongOf(loc.dn), sn = nearStn(loc.la, loc.lo);
  const p = kstParts(loc.t), at = ' (' + pad2(p.mo) + '\uc6d4' + pad2(p.d) + '\uc77c' + pad2(p.h) + '\uc2dc' + pad2(p.mi) + '\ubd84 \uae30\uc900)';          // s418: \uc774 \uc704\uce58\ub97c \ubc1b\uc740 \ub54c(\ud55c\uad6d\uc2dc\uac04)
  return nm + ' \uc704\uce58: ' + (dong || '\ud655\uc778 \uc911') + at + (sn ? ' (' + sn.n + '\uc5ed \uc8fc\ubcc0 ' + fmtDist(sn.m) + ')' : '');
}
function ga(nm) {                                              // '\ubbfc\uc9c0' -> '\ubbfc\uc9c0\uac00' \u00b7 '\ucca0\uc218' -> '\ucca0\uc218\uac00' \u00b7 \ubc1b\uce68 \uc788\uc73c\uba74 '\uc774\uac00' ('00\uc774\uac00')
  const c = nm.charCodeAt(nm.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? nm + '\uc774\uac00' : nm + '\uac00';
}
const daysTxt = (m) => { const a = []; for (let i = 0; i < 7; i++) if ((m >> i) & 1) a.push(WD[i]); return a.length === 7 ? '\ub9e4\uc77c' : a.join('\u00b7'); };
function ago(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 45) return '\ubc29\uae08';
  if (s < 3600) return Math.round(s / 60) + '\ubd84 \uc804';
  if (s < 86400) return Math.floor(s / 3600) + '\uc2dc\uac04 \uc804';
  return Math.floor(s / 86400) + '\uc77c \uc804';
}

const AUTH_MAX = 20000;
const authOk = new Map();                                   // \ubc29\uae08 \ud655\uc778\ud55c \uae30\uae30\ub294 5\ubd84 \ub3d9\uc548 \ub2e4\uc2dc \uc77d\uc9c0 \uc54a\ub294\ub2e4(\uc694\uccad\ub9c8\ub2e4 \ud45c \uc77d\uae30 \u00b7 \ud574\uc2dc\ub97c \uc544\ub080\ub2e4)
const seenAt = new Map();                                    // s542: \uc774 \uc11c\ubc84\uac00 \ub9c8\uc9c0\ub9c9\uc73c\ub85c ls \ub97c \uc801\uc740 \uc2dc\uac01(\uae30\uae30\ubcc4)
async function seen(DB, id) {
  const now = Date.now();
  if (now - (seenAt.get(id) || 0) < SEEN_GAP) return;
  if (seenAt.size >= AUTH_MAX) seenAt.clear();
  seenAt.set(id, now);
  try { await DB.prepare('UPDATE devices SET ls=? WHERE id=? AND ls<?').bind(now, id, now - SEEN_GAP).run(); } catch (e) { /* \uae30\ub85d\uc744 \ubabb \ud574\ub3c4 \uc694\uccad\uc740 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ }
}
async function auth(req, DB, role) {
  const id = req.headers.get('x-id'), sec = req.headers.get('x-sec');
  if (!okId(id) || !okSec(sec)) return null;
  const ck = role + id + sec, hit = authOk.get(ck);
  if (hit && hit > Date.now()) { await platFrom(req, DB, role, id); await seen(DB, id); return id; }
  const r = await DB.prepare('SELECT sh FROM devices WHERE id=? AND role=?').bind(id, role).first();
  if (!r) return null;
  if (r.sh !== (await sha(sec))) return null;
  if (authOk.size >= AUTH_MAX) { let n = AUTH_MAX >> 3; for (const k of authOk.keys()) { authOk.delete(k); if (--n <= 0) break; } }          // s424: \uac00\ub4dd \ucc28\uba74 \uc804\ubd80 \uc9c0\uc6b0\uc9c0 \uc54a\uace0 \uc624\ub798\ub41c \uac83 1/8 \ub9cc(\uc804\ubd80 \uc9c0\uc6b0\uba74 \ud55c\uaebc\ubc88\uc5d0 \ub2e4\uc2dc \uc77d\ub290\ub77c \ubab0\ub9b0\ub2e4)
  authOk.set(ck, Date.now() + 300000);
  await platFrom(req, DB, role, id);
  await seen(DB, id);
  return id;
}
/** s469: \uac00\uc871\uad6c\uc131\uc6d0(role c) \uae30\uae30\uac00 x-plat(ios | android)\ub85c \uc54c\ub9ac\uba74 \ucde8\ub4dd\uacbd\ub85c\ub97c devices.pl \uc5d0 \ub9de\ucd98\ub2e4 \u2014 \uc2e4\ud328\ud574\ub3c4 \uc694\uccad\uc740 \ub9c9\uc9c0 \uc54a\ub294\ub2e4. */
async function platFrom(req, DB, role, id) {
  if (role !== 'c') return;
  const pl = platOf(req.headers.get('x-plat'));
  if (pl) { try { await platNote(DB, id, pl); } catch (e) { /* \uc774\uc804 \uac12\uc774 \uadf8\ub300\ub85c \ub0a8\ub294\ub2e4 */ } }
}

async function linkedCount(DB, cid) {
  const r = await DB.prepare('SELECT COUNT(*) n FROM links WHERE cid=?').bind(cid).first();
  return r ? r.n : 0;
}
async function isLinked(DB, cid, pid) {
  return !!(await DB.prepare('SELECT 1 x FROM links WHERE cid=? AND pid=?').bind(cid, pid).first());
}
async function starsOf(DB, cid) {
  const r = await DB.prepare('SELECT n FROM stars WHERE cid=?').bind(cid).first();
  return r ? r.n : 0;
}
/** \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\ub97c n \ub9cc\ud07c \ub35c\uc5b4 \ub0b8\ub2e4(\ubaa8\uc790\ub77c\uba74 false \u00b7 0 \uc544\ub798\ub85c \ub0b4\ub824\uac00\uc9c0 \uc54a\ub294\ub2e4) */
async function takeStars(DB, cid, n) {
  const r = await DB.prepare('UPDATE stars SET n=n-? WHERE cid=? AND n>=?').bind(n, cid, n).run();
  return !!(r && r.meta && r.meta.changes > 0);
}
async function addStars(DB, cid, n) {
  await DB.prepare('INSERT INTO stars(cid,n) VALUES(?,?) ON CONFLICT(cid) DO UPDATE SET n=n+excluded.n').bind(cid, n).run();
}
/** s422: \ub4f1\ub85d\ud55c \uc7a5\uc18c\uc5d0 \ub3c4\ucc29\ud558\uba74 \uadf8 \uc7a5\uc18c \u00b7 \uadf8\ub0a0(\ud55c\uad6d\uc2dc\uac04) \uccab \ub3c4\ucc29\uc5d0 \ud55c\ud574 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ARRIVE_PT. \uc2dc\uac01 \uaddc\uce59\uc774 \uc5c6\ub294 \uc7a5\uc18c(\uc694\uc77c\uc744 \uc548 \uace0\ub978 \uc7a5\uc18c)\ub098 '\ucd9c\ubc1c'\uc744 \uc548 \ub20c\ub800\uc5b4\ub3c4 \ubc1b\uace0, \uac19\uc740 \uacf3\uc744 \ud558\ub8e8\uc5d0 \uc5ec\ub7ec \ubc88 \uc624\uac00\ub3c4 \ud55c \ubc88\ub9cc(\ud3ec\uc778\ud2b8 \ubd88\ub9ac\uae30 \ubc29\uc9c0). \ubc1b\uc558\uc73c\uba74 true. */
async function arrivePay(DB, cid, plId, now) {
  const r = await DB.prepare('INSERT OR IGNORE INTO zt(k,t) VALUES(?,?)').bind('pt:' + cid + ':' + plId + ':' + kstParts(now).ds, now).run();
  if (!(r && r.meta && r.meta.changes > 0)) return false;
  await addStars(DB, cid, ARRIVE_PT);
  return true;
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc2e4\uc2dc\uac04: \ubc14\ub014 \ub54c\ub9c8\ub2e4 rev \ub97c \uc62c\ub9ac\uace0, \uae30\ub2e4\ub9ac\ub294 \ucabd\uc740 \ubc14\ub00c\ub294 \uc989\uc2dc \uae68\uc5b4\ub09c\ub2e4 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const waiters = new Map();                                  // \uac19\uc740 \uc11c\ubc84 \uc548\uc5d0\uc11c \uae30\ub2e4\ub9ac\ub294 \ucabd(\ubc14\ub00c\uba74 0.6\ucd08\ub97c \uae30\ub2e4\ub9ac\uc9c0 \uc54a\uace0 \uace7\ubc14\ub85c \uae68\uc6b4\ub2e4)
function wakeAll(cid) { const w = waiters.get(cid); if (w) { waiters.delete(cid); for (const f of w) f(); } }
function sleepOrWake(cid, ms) {
  return new Promise((res) => {
    let w = waiters.get(cid); if (!w) { w = new Set(); waiters.set(cid, w); }
    const done = () => { clearTimeout(tm); w.delete(done); if (!w.size) waiters.delete(cid); res(); };
    const tm = setTimeout(done, ms); w.add(done);
  });
}
// s425: \ud5c8\ube0c(Durable Object, \uc120\ud0dd)\uac00 \uc5f0\uacb0\ub3fc \uc788\uc73c\uba74 \ubc14\ub010 rev \ub97c \uc54c\ub824 \uae30\ub2e4\ub9ac\ub294 \ucabd\uc744 \uc11c\ubc84\uac00 \ub2ec\ub77c\ub3c4 \uace7\ubc14\ub85c \uae68\uc6b4\ub2e4. \uc5c6\uc73c\uba74 \uc774\uc804\uacfc \ub611\uac19\ub2e4.
// s426: WebSocket \ucd08\uc778\uc885 \uc2a4\uc704\uce58 \u2014 \uc6cc\ucee4 \ubcc0\uc218 WS_MODE: \uc5c6\uc74c/off = \uaebc\uc9d0(\uae30\ubcf8, \uc608\uc804 \uadf8\ub300\ub85c) \u00b7 canary = WS_CANARY(\uc27c\ud45c\ub85c \uac00\uc871\uad6c\uc131\uc6d0 \uc544\uc774\ub514)\ub9cc \u00b7 all = \ubaa8\ub450. \ud5c8\ube0c(FAM)\uac00 \uc5f0\uacb0\ub3fc \uc788\uc5b4\uc57c \ud55c\ub2e4.
const wsOn = (env, cid) => { const md = env && env.WS_MODE; if (!md || !env.FAM) return false; if (md === 'all') return true; return md === 'canary' && String(env.WS_CANARY || '').split(',').some((x) => x.trim() === cid); };
const famHub = (cid) => { const e = ENVG; return e && e.FAM && e.FAM.idFromName ? e.FAM.get(e.FAM.idFromName(cid)) : null; };
async function bump(DB, cid) {
  const hub = famHub(cid);
  if (!hub) { await DB.prepare('INSERT INTO rev(cid,n) VALUES(?,1) ON CONFLICT(cid) DO UPDATE SET n=n+1').bind(cid).run(); wakeAll(cid); return; }
  const r = await DB.prepare('INSERT INTO rev(cid,n) VALUES(?,1) ON CONFLICT(cid) DO UPDATE SET n=n+1 RETURNING n').bind(cid).first();
  wakeAll(cid);
  later(hub.fetch('https://hub/bump?rev=' + (r ? r.n : 0)));
}
/** \uc77d\uc74c(\uce74\ud1a1\uc758 '1'): \ubd80\ubaa8(p)\u00b7\uac00\uc871\uad6c\uc131\uc6d0(c)\uac00 \ub300\ud654\ubc29\uc744 \uc2e4\uc81c\ub85c \ubcf4\ub294 \ub3d9\uc548 \uac00\uc7a5 \ucd5c\uadfc \uae00(chat.id)\uae4c\uc9c0 \uc77d\uc740 \uac83\uc73c\ub85c \uc801\ub294\ub2e4. \ubc14\ub00c\uc5c8\uc744 \ub54c\ub9cc true(\uadf8\ub9ac\uace0 \ud654\uba74 \uac31\uc2e0 \uc2e0\ud638). */
async function rdMap(DB, cid) {
  const o = { p: 0, c: 0, pp: {} };      // pp: \ubd80\ubaa8 \ud55c \uc0ac\ub78c\ub9c8\ub2e4 \uc5b4\ub514\uae4c\uc9c0 \uc77d\uc5c8\ub098(\uac00\uc871\ub300\ud654\uc758 \uc548 \uc77d\uc740 \uc0ac\ub78c \uc218 \u2014 \uce74\ud1a1\ucc98\ub7fc)
  ((await DB.prepare('SELECT s,id FROM chat_rd WHERE cid=?').bind(cid).all()).results || []).forEach((r) => { if (r.s === 'p' || r.s === 'c') o[r.s] = r.id; else if (r.s.slice(0, 2) === 'p:') o.pp[r.s.slice(2)] = r.id; });
  return o;
}
/** \ubd80\ubaa8 \ud55c \uc0ac\ub78c\ub9c8\ub2e4\uc758 \uc77d\uc74c \uae30\ub85d\uc774 \uc0dd\uae30\uae30 \uc804 \uae00(\uc774 \ubc88\ud638\uae4c\uc9c0)\uc740 \uc608\uc804 '\ubd80\ubaa8 \ub204\uad6c\ub4e0 \uc77d\uc5c8\uc73c\uba74 \uc77d\uc74c' \uae30\ub85d\uc744 \uadf8\ub300\ub85c \uc4f4\ub2e4. \ucc98\uc74c \ubd80\ub97c \ub54c\uc758 \uac00\uc7a5 \ud070 \uae00 \ubc88\ud638\ub97c \ud55c \ubc88\ub9cc \uc801\uc5b4 \ub454\ub2e4. */
async function rdBase(DB) {
  let r = await DB.prepare("SELECT v FROM meta WHERE k='rdpp'").first();
  if (!r) {
    const m = await DB.prepare('SELECT MAX(id) m FROM chat').first();
    await DB.prepare("INSERT OR IGNORE INTO meta(k,v) VALUES('rdpp',?)").bind(String((m && m.m) || 0)).run();
    r = await DB.prepare("SELECT v FROM meta WHERE k='rdpp'").first();
  }
  return (r && +r.v) || 0;
}
async function markRd(DB, cid, side, pid) {
  const m = await DB.prepare('SELECT MAX(id) m FROM chat WHERE cid=?').bind(cid).first();
  const mx = (m && m.m) || 0;
  if (!mx) return false;
  if (side === 'p' && pid) await rdBase(DB);
  const r = await DB.prepare('INSERT INTO chat_rd(cid,s,id) VALUES(?,?,?) ON CONFLICT(cid,s) DO UPDATE SET id=excluded.id WHERE chat_rd.id<excluded.id').bind(cid, side, mx).run();
  let ch = !!(r && r.meta && r.meta.changes > 0);
  if (side === 'p' && pid) {                                                    // \uc774 \ubd80\ubaa8\uac00 \uc77d\uc5c8\ub2e4\ub294 \uac83\ub3c4 \ub530\ub85c \uc801\ub294\ub2e4(\ub2e4\ub978 \ubd80\ubaa8\uac00 \uba3c\uc800 \uc77d\uc5c8\uc5b4\ub3c4 \uc774 \ubd80\ubaa8\uc758 \ubaab\uc740 \ub530\ub85c \uc13c\ub2e4)
    const r2 = await DB.prepare('INSERT INTO chat_rd(cid,s,id) VALUES(?,?,?) ON CONFLICT(cid,s) DO UPDATE SET id=excluded.id WHERE chat_rd.id<excluded.id').bind(cid, 'p:' + pid, mx).run();
    if (r2 && r2.meta && r2.meta.changes > 0) ch = true;
  }
  if (ch) await bump(DB, cid);
  return ch;
}
async function revOf(DB, cid) {
  const r = await DB.prepare('SELECT n FROM rev WHERE cid=?').bind(cid).first();
  return r ? r.n : 0;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** since \uc640 \ub2e4\ub978 rev \uac00 \ub420 \ub54c\uae4c\uc9c0(\ucd5c\ub300 WAIT_MS) 0.6\ucd08\ub9c8\ub2e4 \ubcf8\ub2e4. \uae30\ub2e4\ub9ac\ub294 \ub3d9\uc548 \uc2dc\uac01\uc774 \ub418\uc5b4 \uc0dd\uae30\ub294 \uc77c(\uc54c\ub9bc)\ub3c4 \uac00\ub054 \ucc59\uae34\ub2e4. */
async function waitRev(DB, cid, since, now0) {
  const end = Date.now() + WAIT_MS;
  let n = await revOf(DB, cid), i = 0;
  const hub = n === since ? famHub(cid) : null;
  if (hub) {                                                // s425: \ud5c8\ube0c\uc5d0\uc11c \uae30\ub2e4\ub9b0\ub2e4 \u2014 \uae30\ub2e4\ub9ac\ub294 \ub3d9\uc548 DB \uc77d\uae30 \uc5c6\uc74c(5\ucd08\uc5d0 \ud55c \ubc88 \uc548\uc804 \ud655\uc778), \ubc14\ub00c\uba74 \uc11c\ubc84\uac00 \ub2ec\ub77c\ub3c4 \uace7\ubc14\ub85c \uae68\uc5b4\ub09c\ub2e4
    let bad = 0;
    while (n === since && Date.now() < end) {
      const slice = Math.min(HUB_SLICE, end - Date.now());
      let woke = false;
      try { const r = await hub.fetch('https://hub/wait?rev=' + n + '&ms=' + slice); const j = await r.json(); woke = !!(j && j.woke); bad = 0; }
      catch (e) { bad++; await sleepOrWake(cid, WAIT_STEP); }                          // \ud5c8\ube0c\uac00 \uc751\ub2f5\ud558\uc9c0 \uc54a\uc73c\uba74 \uadf8 \uc0ac\uc774\ub294 \uc608\uc804\ucc98\ub7fc
      if (bad >= 3) break;                                  // \ud5c8\ube0c\uac00 \uacc4\uc18d \uc548 \ub418\uba74 \uc544\ub798 \uc608\uc804 \ubc29\uc2dd\uc73c\ub85c
      n = await revOf(DB, cid);
      if (n === since && woke) await sleepOrWake(cid, WAIT_STEP);       // \ud5c8\ube0c\ub294 \ubc14\ub00c\uc5c8\ub2e4\ub294\ub370 DB \uac12\uc740 \uadf8\ub300\ub85c(\ud5c8\ube0c \uac12\uc774 \uc5b4\uae0b\ub0a8) \u2014 \ube59\ube59 \ub3cc\uc9c0 \uc54a\uac8c \uc7a0\uae50 \uc270\ub2e4
      await tripsSync(DB, cid, Date.now());
    }
    if (n !== since || bad < 3) return n;
  }
  while (n === since && Date.now() < end) {
    await sleepOrWake(cid, WAIT_STEP);
    i++;
    if (i % 5 === 0) await tripsSync(DB, cid, Date.now());
    n = await revOf(DB, cid);
  }
  return n;
}

const prunedAt = new Map();
async function prune(DB, cid, now) {
  if (now - (prunedAt.get(cid) || 0) < 600000) return;           // 10\ubd84\uc5d0 \ud55c \ubc88\ub9cc \uccad\uc18c
  prunedAt.set(cid, now);
  await DB.batch([
    DB.prepare('DELETE FROM chat WHERE cid=? AND t<?').bind(cid, now - CHAT_KEEP),
    DB.prepare('DELETE FROM chat WHERE cid=? AND id NOT IN (SELECT id FROM chat WHERE cid=? ORDER BY id DESC LIMIT ?)').bind(cid, cid, MAX_CHAT),
    DB.prepare('DELETE FROM quests WHERE cid=? AND id NOT IN (SELECT id FROM quests WHERE cid=? ORDER BY t DESC LIMIT ?)').bind(cid, cid, MAX_QUEST),
    DB.prepare('DELETE FROM evs WHERE cid=? AND (t<? OR id NOT IN (SELECT id FROM evs WHERE cid=? ORDER BY id DESC LIMIT ?))').bind(cid, now - EV_KEEP, cid, MAX_EV),
    DB.prepare('DELETE FROM locs WHERE cid=? AND (t<? OR id NOT IN (SELECT id FROM locs WHERE cid=? ORDER BY id DESC LIMIT ?))').bind(cid, now - TRAIL_KEEP, cid, MAX_TRAIL),
    DB.prepare('DELETE FROM codes WHERE exp<?').bind(now),
    DB.prepare('DELETE FROM trips WHERE cid=? AND day<?').bind(cid, kstParts(now - 30 * DAY).ds),
  ]);
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc7a5\uc18c \uc77c\uc815: \uc2dc\uac01\uc774 \ub418\uba74 \uc624\ub298\uc758 \uc774\ub3d9(trip)\uc744 \ub9cc\ub4e0\ub2e4 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const plCache = new Map();                                  // \uc7a5\uc18c\uac00 \uc788\ub294 \uac00\uc871\uad6c\uc131\uc6d0\uc778\uc9c0 \uc7a0\uae50 \uae30\uc5b5(\uc5c6\uc73c\uba74 \uae30\ub2e4\ub9ac\ub294 \ub3d9\uc548 \uc7a5\uc18c \ud45c\ub97c \uc77d\uc9c0 \uc54a\ub294\ub2e4)
async function tripsSync(DB, cid, now) {            // s424: \uc77d\uc740 \uc7a5\uc18c \ubaa9\ub85d\uc744 \ub3cc\ub824\uc900\ub2e4(\uc704\uce58 \ubcf4\uace0\uac00 \uac19\uc740 \ud45c\ub97c \ub610 \uc77d\uc9c0 \uc54a\uac8c \u2014 \uacb0\uacfc\ub294 \uadf8\ub300\ub85c, \ud638\ucd9c\ub9cc 1\ubc88 \uc801\uac8c)
  const pc = plCache.get(cid);
  if (pc && now < pc.exp && !pc.has) return null;                  // \uc7a5\uc18c \uc5c6\uc74c\uc73c\ub85c \uae30\uc5b5\ud574 \ub454 \uac00\uc871\uad6c\uc131\uc6d0 \u2014 \uc77d\uc9c0 \uc54a\uc558\ub2e4(null)
  const pls = (await DB.prepare('SELECT id,name,la,lo,hh,mm,days FROM places WHERE cid=?').bind(cid).all()).results || [];
  if (plCache.size > 20000) plCache.clear();
  plCache.set(cid, { has: pls.length > 0, exp: now + (pls.length ? 300000 : 20000) });
  if (!pls.length) return pls;
  const kp = kstParts(now), st = [];
  for (const pl of pls) {
    if (!((pl.days >> kp.wd) & 1)) continue;
    const eta = etaOf(pl, now);
    if (now < eta - LEAD || now > eta + STAY) continue;
    st.push(DB.prepare("INSERT OR IGNORE INTO trips(id,cid,pl,day,st,tn) VALUES(?,?,?,?,'due',?)").bind(pl.id + ':' + kp.ds, cid, pl.id, kp.ds, now));
  }
  if (!st.length) return pls;
  const rs = await DB.batch(st);
  if (rs.some((r) => r && r.meta && r.meta.changes > 0)) await bump(DB, cid);
  return pls;
}
async function todayTrips(DB, cid, now) {
  const kp = kstParts(now);
  return (await DB.prepare('SELECT t.id id,t.pl pl,t.st st,t.tn tn,t.tk tk,t.td td,t.ta ta,t.tc tc,p.name name,p.la la,p.lo lo,p.hh hh,p.mm mm FROM trips t JOIN places p ON p.id=t.pl WHERE t.cid=? AND t.day=?').bind(cid, kp.ds).all()).results || [];
}

/** \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uadf8\ub9ac\ub294 \ubaa8\ub4e0 \uac83: \uc5f0\uacb0 \uc218 \u00b7 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \u00b7 \uc54c\ub9bc(prompt) \u00b7 \ub0a8\uc740 \uac70\ub9ac \uc54c\uc57d(trip). \uacc4\uc0b0\uc740 \ubaa8\ub450 \uc5ec\uae30\uc11c. */
async function childState(DB, cid, now) {
  await tripsSync(DB, cid, now);
  const rows = await todayTrips(DB, cid, now);
  const loc = await DB.prepare('SELECT la,lo,t FROM loc WHERE cid=?').bind(cid).first();
  const out = { linked: await linkedCount(DB, cid), stars: await starsOf(DB, cid) };
  const fr = (await DB.prepare('SELECT l.pid pid,l.pnm pnm,l.t t,d.ls ls FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? ORDER BY l.t').bind(cid).all()).results || [];
  out.fam = await Promise.all(fr.map(async (r) => ({ k: await famKey(r.pid), nm: r.pnm || '', t: r.t, ls: r.ls || 0 })));      // s542: \uac00\uc871 \ud55c \uba85\uc529 \ub04a\uae30(\uad00\ub9ac \ud654\uba74)
  let go = null, due = null;
  for (const r of rows) {
    const eta = dayStart(now) + (r.hh * 60 + r.mm) * 60000;
    if (r.st === 'go') { if (!go || eta < go.eta) go = { r, eta }; } else if (r.st === 'due' && now <= eta + PROMPT_AFTER) { if (!due || eta < due.eta) due = { r, eta }; }
  }
  if (go) {
    const r = go.r;
    let m = null, fresh = false;
    if (loc) { m = hav(loc.la, loc.lo, r.la, r.lo); fresh = now - loc.t <= LOC_FRESH; }
    out.trip = { id: r.id, name: r.name, near: m != null && m <= ARR_M && fresh, dist: m == null ? '' : fmtDist(m), text: m == null ? r.name + '\uae4c\uc9c0 \uc704\uce58\ub97c \ud655\uc778\ud558\ub294 \uc911\uc774\uc5d0\uc694' : r.name + '\uae4c\uc9c0 ' + fmtDist(m), hint: m != null && m <= ARR_M && fresh ? '\ub3c4\ucc29\ud588\uc5b4\uc694! \ud655\uc778\uc744 \ub20c\ub7ec\uc694' : '\ub3c4\ucc29\ud558\uba74 \ud655\uc778\uc744 \ub20c\ub7ec\uc694' };
  }
  const cl = await DB.prepare("SELECT k,st,rn FROM calls WHERE cid=? AND k IN ('sos','pick') AND st IN (0,1) AND t>? ORDER BY t DESC LIMIT 1").bind(cid, now - CALL_OPEN_MS).first();
  const cnp = cl && cl.st === 0 ? await pushable(DB, cid, cl.k === 'sos') : 1;          // s589: \uc54c\ub9bc\uc744 \ubc1b\uc744 \uc218 \uc788\ub294 \uac00\uc871\uc774 \ud55c \uba85\ub3c4 \uc5c6\uc73c\uba74 '\uc54c\ub838\uc5b4\uc694' \ub77c\uace0 \ud558\uc9c0 \uc54a\ub294\ub2e4
  if (cl) out.call = { k: cl.k, st: cl.st, text: cl.st === 1 ? callAck(cl.k) : cnp === 0 ? (cl.k === 'sos' ? '\uc9c0\uae08 \uc54c\ub9bc\uc744 \ubc1b\uc744 \uc218 \uc788\ub294 \uac00\uc871\uc774 \uc5c6\uc5b4\uc694. \uac00\uc871\uc774\ub098 119\uc5d0 \uc9c1\uc811 \uc804\ud654\ud574 \uc8fc\uc138\uc694' : '\uc9c0\uae08 \uc54c\ub9bc\uc744 \ubc1b\uc744 \uc218 \uc788\ub294 \uac00\uc871\uc774 \uc5c6\uc5b4\uc694. \uc9c1\uc811 \uc804\ud654\ud574 \uc8fc\uc138\uc694') : cl.rn > 0 ? '\uc544\uc9c1 \ud655\uc778 \uc804\uc774\ub77c \uac00\uc871\uc5d0\uac8c \ub2e4\uc2dc \uc54c\ub838\uc5b4\uc694. \uae09\ud558\uba74 119\uc5d0 \uc804\ud654\ud574 \uc8fc\uc138\uc694' : cl.k === 'sos' ? '\uac00\uc871\uc5d0\uac8c \uc54c\ub838\uc5b4\uc694. \ud655\uc778\ud558\uc9c0 \uc54a\uc73c\uba74 1\ubd84 \ub4a4\uc5d0 \ub2e4\uc2dc \uc54c\ub824\uc694' : '\uac00\uc871\uc5d0\uac8c \uc54c\ub838\uc5b4\uc694' };
  out.cheers = ((await DB.prepare('SELECT x FROM cheers WHERE cid=? ORDER BY id LIMIT ?').bind(cid, MAX_CHEER).all()).results || []).map((r) => r.x);
  if (due) out.prompt = { id: due.r.id, name: due.r.name, text: hmTxt(due.r.hh, due.r.mm) + '\uae4c\uc9c0 ' + due.r.name + '\uc5d0 \uac00\uc57c\ud574\uc694!' };
  return out;
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \ud654\uba74 (\uc571\uc740 \uadf8\ub9ac\uae30\ub9cc \ud55c\ub2e4) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const b = (t, o) => Object.assign({ t }, o || {});
const item = (label, act, on) => b('i', { label, act, on });
function kst(t) {
  const d = new Date(t + KST), h = d.getUTCHours();
  return d.getUTCMonth() + 1 + '/' + d.getUTCDate() + ' ' + (h < 12 ? '\uc624\uc804' : '\uc624\ud6c4') + ' ' + (h % 12 || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0');
}

async function chatScreen(DB, cid, now) {
  const rows = (await DB.prepare('SELECT id,f,x,t,pn FROM chat WHERE cid=? AND t>=? ORDER BY id ASC LIMIT ?').bind(cid, now - CHAT_KEEP, MAX_CHAT).all()).results || [];
  const [rd, base, lk] = await Promise.all([rdMap(DB, cid), rdBase(DB), DB.prepare('SELECT pid,t FROM links WHERE cid=?').bind(cid).all()]);
  const ps = (lk.results || []).map((r) => ({ t: r.t, rd: Math.max(rd.pp[r.pid] || 0, Math.min(rd.p, base)) }));      // \ubd80\ubaa8\ub9c8\ub2e4 \uc5b4\ub514\uae4c\uc9c0 \uc77d\uc5c8\ub098(\uae00 \ubc88\ud638)
  const unread = (m) => ps.filter((p) => p.t <= m.t && p.rd < m.id).length;      // \uce74\ud1a1\ucc98\ub7fc: \uadf8 \uae00\uc744 \uc4f4 \uc0ac\ub78c\uacfc \ub098\ub97c \ube80, \uc544\uc9c1 \uc548 \ubcf8 \uc0ac\ub78c \uc218(\uae00\ubcf4\ub2e4 \ub098\uc911\uc5d0 \uc5f0\uacb0\ub41c \ubd80\ubaa8\ub294 \uc138\uc9c0 \uc54a\ub294\ub2e4)
  const today = kstParts(now).ds;
  const stamp = (t) => (kstParts(t).ds === today ? '' : kstParts(t).mo + '/' + kstParts(t).d + ' ') + clock(t);
  const a = [b('head', { text: '\uac00\uc871\ub300\ud654' })];
  const k1 = [b('text', { text: '\uae00\uc790\ub9cc \ubcf4\ub0bc \uc218 \uc788\uc5b4\uc694. \ub300\ud654\ub294 7\uc77c\uc774 \uc9c0\ub098\uba74 \uc9c0\uc6cc\uc838\uc694.', sub: '1', tight: '1' })];
  if (!rows.length) k1.push(b('text', { text: '\uc544\uc9c1 \ub300\ud654\uac00 \uc5c6\uc5b4\uc694. \uac00\uc871\uc774 \uc5f0\uacb0\ub418\uba74 \uc5ec\uae30\uc11c \uc774\uc57c\uae30\ud560 \uc218 \uc788\uc5b4\uc694.', sub: '1', tight: '1' }));
  a.push(b('box', { flush: '1', kids: k1 }));
  const k2 = rows.map((m) => {
    const n = unread(m), me = m.f === 'c';
    return b('msg', Object.assign({ text: m.x, me: me ? '1' : '0', time: stamp(m.t) }, me ? {} : { nick: m.pn || '\uac00\uc871' }, n > 0 ? { un: String(n) } : {}));
  });
  k2.push(b('input', { hint: '\uba54\uc2dc\uc9c0\ub97c \uc785\ub825\ud574\uc694', act: 'chat.send' }));
  a.push(b('box', { fill: '1', flush: '1', kids: k2, unall: String(ps.length) }));      // unall: \ubc29\uae08 \ubcf4\ub0b8 \uae00\uc5d0 \uc571\uc774 \uba3c\uc800 \ubd99\uc77c '\uc548 \uc77d\uc740 \uc0ac\ub78c \uc218'(= \uc5f0\uacb0\ub41c \ubd80\ubaa8 \uc218)
  return { mode: 'scroll', bottom: '1', blocks: a };
}

// \ud018\uc2a4\ud2b8 \ud654\uba74: \uc704(\uc81c\ubaa9 \u00b7 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \u00b7 \uce78 \ub450 \uac1c)\ub294 \uadf8\ub300\ub85c \uc788\uace0, \uce78 \uc544\ub798 \ubaa9\ub85d\ub9cc \uc88c\uc6b0\ub85c \ubc00\ub824 \ub3c8\ub2e4(\uc571\uc774 \uce78 \uc544\ub798\ub97c \ud55c \ub369\uc5b4\ub9ac\ub85c \ubbfc\ub2e4).
async function questScreen(DB, cid, tab) {
  const rows = (await DB.prepare('SELECT id,k,x,s,pt FROM quests WHERE cid=? ORDER BY t DESC LIMIT ?').bind(cid, MAX_QUEST).all()).results || [];
  const star = await starsOf(DB, cid);
  const kid = tab !== 'p';
  const nc = rows.filter((q) => q.k !== 'p').length, np = rows.length - nc;
  const act = rows.filter((q) => (q.k !== 'p' ? q.s === QS_WAIT || q.s === QS_ON : q.s === QS_REP)).length;          // \ub0b4\uac00 \ub20c\ub7ec\uc57c \ud558\ub294 \uac83
  const pend = rows.filter((q) => q.k === 'p' && q.s === QS_WAIT).length;
  const a = [b('head', { text: '\ud018\uc2a4\ud2b8' })];
  a.push(b('stars', { n: star, label: '\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8', sub: act > 0 ? '\ub0b4\uac00 \ud560 \uc77c ' + act + '\uac1c' : '' }));
  a.push(b('chips', { eq: '1', loop: '1', items: [item('\uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 ' + nc, 'quest.tab:c', kid ? '1' : '0'), item('\ubd80\ubaa8\ub2d8 \ubbf8\uc158 ' + np, 'quest.tab:p', kid ? '0' : '1')] }));
  a.push(b('text', { text: kid ? '\uac00\uc871\uc774 \ubcf4\ub0b4 \uc8fc\uc2e0 \ubbf8\uc158\uc774\uc5d0\uc694. \uc2b9\ub099\ud558\uace0 \ud574\ub0b8 \ub4a4 \uc644\ub8cc\ub97c \ub204\ub974\uba74 \uac00\uc871\uc774 \ud655\uc778\ud558\uace0, \uadf8\ub7ec\uba74 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 \uc62c\ub77c\uac00\uc694.' : '\ub0b4\uac00 \uac00\uc871\uc5d0\uac8c \ubcf4\ub0b4\ub294 \ubbf8\uc158\uc774\uc5d0\uc694(\ud55c \ubc88\uc5d0 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + SEND_COST + '). \uac00\uc871\uc774 \uc2b9\ub099\ud558\uba74 ' + SEND_COST + '\uc774 \ucc28\uac10\ub418\uace0, \uac00\uc871\uc774 \uc644\ub8cc\ud558\uba74 \ub0b4\uac00 \ud655\uc778\ud574\uc694.', sub: '1' }));
  if (!kid) a.push(b('input', { hint: '\uac00\uc871\uc5d0\uac8c \ubcf4\ub0bc \ubbf8\uc158\uc744 \uc801\uc5b4\uc694 (\ud3ec\uc778\ud2b8 ' + SEND_COST + ')', act: 'quest.send' }));
  let shown = 0;
  for (const q of rows) {
    if ((q.k === 'p') === kid) continue;
    const p = q.pt || 1;
    let st, tone = '0', btns = null;
    if (kid) {
      if (q.s === QS_WAIT) { st = '\uc0c8 \ubbf8\uc158\uc774\uc5d0\uc694 \u00b7 \ud574\ub0b4\uba74 \ud3ec\uc778\ud2b8 +' + p; tone = '1'; btns = [item('\uc2b9\ub099', 'quest.accept:' + q.id, '1'), item('\uac70\uc808', 'quest.reject:' + q.id, '0')]; }
      else if (q.s === QS_ON) { st = '\uc9c4\ud589 \uc911 \u00b7 \ub2e4 \ud588\uc73c\uba74 \uc644\ub8cc\ub97c \ub20c\ub7ec\uc694 (\ud3ec\uc778\ud2b8 +' + p + ')'; tone = '1'; btns = [item('\uc644\ub8cc', 'quest.fin:' + q.id, '1')]; }
      else if (q.s === QS_REP) { st = '\uc644\ub8cc\ud588\uc5b4\uc694 \u00b7 \uac00\uc871 \ud655\uc778\uc744 \uae30\ub2e4\ub824\uc694'; tone = '1'; }
      else if (q.s === QS_DONE) st = '\uc644\ub8cc! \ud3ec\uc778\ud2b8 +' + p + ' \ubc1b\uc558\uc5b4\uc694';
      else st = '\uac70\uc808\ud55c \ubbf8\uc158\uc774\uc5d0\uc694';
    } else {
      if (q.s === QS_WAIT) { st = '\ub300\uae30 \uc911 \u00b7 \uac00\uc871\uc774 \uc2b9\ub099\ud558\uba74 \ud3ec\uc778\ud2b8 -' + (q.pt || SEND_COST) + ' \ucc28\uac10\ub3fc\uc694'; tone = '1'; }
      else if (q.s === QS_ON) { st = '\uc2b9\ub099! \ud3ec\uc778\ud2b8 -' + (q.pt || SEND_COST) + ' \u00b7 \uac00\uc871\uc774 \ud558\ub294 \uc911\uc774\uc5d0\uc694'; tone = '1'; }
      else if (q.s === QS_REP) { st = '\uac00\uc871\uc774 \uc644\ub8cc\ud588\uc5b4\uc694 \u00b7 \ud655\uc778\ud574 \uc8fc\uc138\uc694'; tone = '1'; btns = [item('\ud655\uc778', 'quest.confirm:' + q.id, '1')]; }
      else if (q.s === QS_DONE) st = '\uc644\ub8cc\ud588\uc5b4\uc694';
      else st = '\uac00\uc871\uc774 \uac70\uc808\ud588\uc5b4\uc694';
    }
    a.push(b('card', { title: q.x, text: st, thumb: '', act: '', tone }));
    if (btns) a.push(b('btns', { items: btns }));
    shown++;
  }
  if (!shown) a.push(b('card', { title: kid ? '\uc544\uc9c1 \ubc1b\uc740 \ubbf8\uc158\uc774 \uc5c6\uc5b4\uc694' : '\uc544\uc9c1 \ubcf4\ub0b8 \ubbf8\uc158\uc774 \uc5c6\uc5b4\uc694', text: kid ? '\uac00\uc871\uc774 \uae38\ub3d9\ubb34 \uc571\uc5d0\uc11c \ubbf8\uc158\uc744 \ubcf4\ub0b4\uba74 \uc5ec\uae30\uc5d0 \ub098\ud0c0\ub098\uc694' : '\uc704 \uce78\uc5d0 \uc801\uc5b4\uc11c \uac00\uc871\uc5d0\uac8c \ubcf4\ub0b4 \ubcf4\uc138\uc694', thumb: '', act: '' }));
  return { mode: 'scroll', blocks: a };
}

async function screenOf(DB, cid, tab, qt, now) {
  if (tab === 'chat') return chatScreen(DB, cid, now);
  if (tab === 'quest') return questScreen(DB, cid, qt);
  return null;
}
/** \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \ud55c \ubc88\uc5d0 \ubc1b\ub294 \ubb36\uc74c: \uc0c1\ud0dc + (\ubcf4\ub294 \ud0ed\uc758) \ud654\uba74\ub4e4 + rev */
async function childBundle(DB, cid, tab, qt, now, rev) {
  const o = Object.assign({ ok: true, rev }, await childState(DB, cid, now));
  if (tab === 'quest') o.screens = { c: await questScreen(DB, cid, 'c'), p: await questScreen(DB, cid, 'p') };
  else if (tab === 'chat') o.screen = await chatScreen(DB, cid, now);
  return o;
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \ubd80\ubaa8(\uae38\ub3d9\ubb34 \uc571) \ud654\uba74: \uae38\ub3d9\ubb34\uc640 \uac19\uc740 \ud654\uba74 \uaddc\uaca9(ScreenCore v1) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function scr(id, head, body, extra) {
  const o = Object.assign({ ok: true, v: 1, screen: id, cover: 'tab', head, body }, extra || {});
  o.rev = hashStr(JSON.stringify([head, body, o.foot || 0]));
  return o;
}
const call = (v, id, t) => { const a = { a: 'call', v }; if (id) a.id = id; if (t) a.t = t; return a; };
const tx = (s, o) => Object.assign({ t: 'text', s, size: 13, color: 'text', pad: [0, 0, 0, 0] }, o || {});
const panel = (kids, o) => Object.assign({ t: 'panel', pad: [14, 10, 14, 0], ip: [14, 12, 14, 12], fill: 'card', line: 'border', r: 14, kids }, o || {});
const btn = (s, act, o) => Object.assign({ t: 'button', s, act, h: 40, size: 13, bold: true, r: 10 }, o || {});
const gold = { fill: 'gold', tc: '#121214', line: 'gold' };
const dlg = () => ({ w: 460, maxh: 0.9, dim: 0.5, top: 0.5, r: 18, mx: 14, fit: false });      // \ubaa8\ub4e0 \ud31d\uc5c5\uc774 \uac19\uc740 \ub113\uc740 \ud3ed(\ub0b4\uc6a9\uc5d0 \ub9de\ucdb0 \uc904\uc9c0 \uc54a\ub294\ub2e4)

async function childrenOf(DB, pid) {
  return (await DB.prepare('SELECT l.cid cid, l.nm nm, COALESCE(s.n,0) stars FROM links l LEFT JOIN stars s ON s.cid=l.cid WHERE l.pid=? ORDER BY l.t ASC').bind(pid).all()).results || [];
}
const nmOf = (c) => (c && c.nm ? c.nm : '\uac00\uc871\uad6c\uc131\uc6d0');

/** \uc9c0\ub3c4 \uc544\ub798 \uc54c\ub9bc \uae00: \uc9c0\uae08 \uc2dc\uac01\uc758 \uc77c\uc815\ub9c8\ub2e4 '\ub3c4\ucc29\ud588\uc5b4\uc694 / \uac00\uace0 \uc788\uc5b4\uc694 / \ub3c4\ucc29\ud558\uc9c0 \uc54a\uc558\uc5b4\uc694 / \uace7 \uac00\uc57c \ud574\uc694' \ub97c \uc5d4\uc9c4\uc774 \uc815\ud55c\ub2e4 */
function alertLines(nm, pls, trips, loc, now) {
  const out = [];
  const kp = kstParts(now), who = ga(nm);
  const act = [];
  for (const pl of pls) {
    if (!((pl.days >> kp.wd) & 1)) continue;
    const eta = etaOf(pl, now);
    if (now < eta - LEAD || now > eta + STAY) continue;
    act.push({ pl, eta, tr: trips.find((t) => t.pl === pl.id) });
  }
  act.sort((x, y) => x.eta - y.eta);
  for (const a of act) {
    const { pl, eta, tr } = a, hmS = clock(eta);
    const d = loc ? hav(loc.la, loc.lo, pl.la, pl.lo) : null;
    const dp = loc && loc.pla != null && loc.plt ? hav(loc.pla, loc.plo, pl.la, pl.lo) : null;
    if (tr && tr.tc) out.push({ tone: 'ok', s: who + ' ' + pl.name + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694 \u00b7 ' + clock(tr.tc) + ' (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' });
    else if (d != null && d <= HERE_M) out.push({ tone: 'ok', s: who + ' ' + pl.name + '\uc5d0 \uc640 \uc788\uc5b4\uc694 \u00b7 ' + (tr && tr.ta ? clock(tr.ta) + ' \ub3c4\ucc29' : '\uc9c0\uae08') });
    else if (now >= eta && tr && tr.ta) out.push({ tone: 'ok', s: who + ' ' + pl.name + '\uc5d0 ' + clock(tr.ta) + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694' });          // s589: \ub2e4\ub140\uac14\ub2e4(\uc9c0\uae08\uc740 \ub2e4\ub978 \uacf3)
    else if (now >= eta && (!loc || now - loc.t > LOST_MS)) out.push({ tone: 'warn', s: who + ' ' + pl.name + '\uc5d0 \ub3c4\ucc29\ud588\ub294\uc9c0 \ud655\uc778\ud560 \uc218 \uc5c6\uc5b4\uc694 (' + hmS + ' \uc57d\uc18d)' });
    else if (now >= eta) {
      const closer = d != null && dp != null && d < dp - 15;
      if ((tr && tr.st === 'go') || closer) out.push({ tone: 'go', s: who + ' ' + pl.name + '\uc5d0 \uac00\uace0 \uc788\uc5b4\uc694' + (d != null ? ' \u00b7 \ub0a8\uc740 ' + fmtDist(d) : '') });
      else out.push({ tone: 'warn', s: who + ' ' + pl.name + '\uc5d0 \ub3c4\ucc29\ud558\uc9c0 \uc54a\uc558\uc5b4\uc694 (' + hmS + ' \uc57d\uc18d)' });
    } else if (tr && tr.st === 'go') out.push({ tone: 'go', s: who + ' ' + pl.name + '\ub85c \ucd9c\ubc1c\ud588\uc5b4\uc694' + (d != null ? ' \u00b7 \ub0a8\uc740 ' + fmtDist(d) : '') });
    else out.push({ tone: 'info', s: hmS + '\uae4c\uc9c0 ' + pl.name + ' \u2014 ' + (tr && tr.st === 'seen' ? '\uc54c\ub9bc\uc744 \ud655\uc778\ud588\uc5b4\uc694' : '\uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc54c\ub9bc\uc744 \ubcf4\ub0c8\uc5b4\uc694') });
  }
  return out;
}

const HUB_CARD_H = 46;                                              // \ud5c8\ube0c \uc704\uc5d0 \uc5b9\ud788\ub294 \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \uce74\ub4dc \ud55c \uc7a5\uc758 \ub192\uc774(dp, \uc5b4\ub9bc) \u2014 \uc9c0\ub3c4\ub97c \uc774\ub9cc\ud07c \uc904\uc778\ub2e4
const EV_SHOW = 50, EV_VIS = 4, HUB_CHAT = 40, CHAT_BOX = 230;     // \ud5c8\ube0c \uc544\ub798 3\uce78\uc740 \uae00 \uc218\uc640 \uc0c1\uad00\uc5c6\uc774 \ud06c\uae30 \uace0\uc815: \ud65c\ub3d9 \uce78 = \uc0c1\ud0dc 2\uc904 + \ud65c\ub3d9 EV_VIS \uc904 \u00b7 \ud018\uc2a4\ud2b8 \uce78 = \ub2e8\ucd94\u00b7\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\u00b7\ubc14\ub85c\uac00\uae30 \u00b7 \ub300\ud654 \uce78 = \uae00 \uc601\uc5ed CHAT_BOX(dp). \ub118\uce58\ub294 \uae00\uc740 \uce78 \uc548\uc5d0\uc11c\ub9cc \uc704\uc544\ub798\ub85c \ubbfc\ub2e4                    
const KIDS_TAB = { label: '\uac00\uc871', icon: 'M12 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM6.8 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17.2 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 12.5c-3.9 0-7 2-7 4.5V22h14v-5c0-2.5-3.1-4.5-7-4.5z' };      // \uac00\uc871 \ubaa8\ub4dc\uc758 \uc544\ub798 \ud0ed(\ud648 \uce78\uc744 \ubc14\uafd4 \uadf8\ub9b0\ub2e4): \uc5b4\ub9b0\uc774 \ubaa8\uc591 + \uae00\uc790 \u2014 \uc571\uc740 \uc774\ub300\ub85c \uadf8\ub9b0\ub2e4
const evWhen = (t, now) => { if (kstParts(t).ds === kstParts(now).ds) return clock(t); const d = new Date(t + KST); return d.getUTCMonth() + 1 + '/' + d.getUTCDate() + ' ' + clock(t); };
/** \ud65c\ub3d9 \ud55c \uc904\uc758 \uae00(\uc885\ub958 k \u00b7 x \ub294 \uc7a5\uc18c \u00b7 \ub3d9\ub124 \u00b7 \uce5c\uad6c \uc774\ub984). \uac00\uc871\uad6c\uc131\uc6d0 \uc774\ub984 nm \uc740 \ubd80\ubaa8\uac00 \uc815\ud55c \uc774\ub984 */
function eul(w) { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? w + '\uc744' : w + '\ub97c'; }
function evText(e, nm) {
  const x = e.x;
  switch (e.k) {
    case 'loc': return '\ud604\uc7ac \uc704\uce58 \u00b7 ' + x;
    case 'mv': return '\uc774\ub3d9 \uc911 \u00b7 ' + x;
    case 'at': return x + ' \uadfc\ucc98\uc5d0 \uc654\uc5b4\uc694';
    case 'lv': return x + '\uc5d0\uc11c \uba40\uc5b4\uc84c\uc5b4\uc694';
    case 'in': return x + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694';
    case 'odd': return '\ud3c9\uc18c\uc640 \ub2e4\ub978 \uacf3\uc5d0 \uba38\ubb3c\ub7ec\uc694 \u00b7 ' + x;
    case 'go': return x + '\ub85c \ucd9c\ubc1c\ud588\uc5b4\uc694';
    case 'done': return x + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694 (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')';
    case 'feed': return ga(nm) + ' ' + x + '\uc5d0\uac8c \ubc25\uc744 \uc92c\uc5b4\uc694';
    case 'clean': return ga(nm) + ' ' + x + '\uc758 \uc751\uac00\ub97c \uce58\uc6cc \uc92c\uc5b4\uc694';
    case 'drop': return ga(nm) + ' ' + eul(x) + ' \uacf5\uc911\uc5d0\uc11c \ub5a8\uc5b4\ub728\ub838\uc5b4\uc694';
    case 'dress': return ga(nm) + ' ' + eul(x) + ' \uafb8\uba70 \uc92c\uc5b4\uc694';
    case 'psleep': return ga(nm) + ' ' + eul(x) + ' \uc7ac\uc6e0\uc5b4\uc694';
    case 'pstudy': return ga(nm) + ' ' + x + '\uc5d0\uac8c \uacf5\ubd80\ub97c \uc2dc\ucf30\uc5b4\uc694';
    case 'pplay': return ga(nm) + ' ' + eul(x) + ' \ub180\uac8c \ud588\uc5b4\uc694';
    case 'sos': return ga(nm) + ' \uae34\uae09 \ud638\ucd9c\uc744 \ud588\uc5b4\uc694' + (x ? ' \u00b7 ' + x + ' \uadfc\ucc98' : '');
    case 'pick': return ga(nm) + ' \ub370\ub9ac\ub7ec \uc640 \ub2ec\ub77c\uace0 \ud588\uc5b4\uc694' + (x ? ' \u00b7 ' + x + ' \uadfc\ucc98' : '');
    case 'arr': return ga(nm) + ' \uc548\uc804\ud558\uac8c \ub3c4\ucc29\ud588\ub2e4\uace0 \uc54c\ub838\uc5b4\uc694' + (x ? ' \u00b7 ' + x : '');
    default: return x;
  }
}
/** \uae38\ub3d9\ubb34 \ud655\uc778 \ud654\uba74(\ud648 \ubc84\ud2bc\uc744 3\ucd08 \ub204\ub974\uba74 \uc624\ub978\ucabd\uc5d0\uc11c \ubc00\ub824 \ub4e4\uc5b4\uc624\ub294 \ud654\uba74) */
async function hubScreen(DB, pid, cid, now) {
  const kids = await childrenOf(DB, pid);
  const cur = kids.find((k) => k.cid === cid) || kids[0];
  if (!cur) return scr('kids', [], [b('text', { t: 'text' })].slice(0, 0).concat([tx('\uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5c6\uc5b4\uc694', { size: 15, bold: true, pad: [16, 24, 16, 6] }), tx('\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\uc758 \uc2dc\ud06c\ub9bf \ud0a4\ub098 QR \ub85c \uc5f0\uacb0\ud574 \uc8fc\uc138\uc694', { color: 'sub', pad: [16, 0, 16, 0] })]));
  cid = cur.cid;
  const nm = nmOf(cur);
  // s421: \uc11c\ub85c \uae30\ub300\uc9c0 \uc54a\ub294 \uc870\ud68c\ub294 \ud55c\uaebc\ubc88\uc5d0 \ubb3b\ub294\ub2e4(\uc608\uc804\uc5d4 16\ubc88\uc744 \uc904\uc904\uc774 \uae30\ub2e4\ub824 \uc9c0\ub09c \uacbd\ub85c\ub97c \uace0\ub97c \ub54c\ub9c8\ub2e4 1~2\ucd08\uac00 \uac78\ub838\ub2e4). \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778\uc774 \uc548 \ub41c \uc0ac\ub78c\uc5d0\uac8c\ub294 \uc77d\uc740 \uac12\uc744 \uc4f0\uc9c0 \uc54a\uace0 \ub3cc\ub824\ubcf4\ub0b8\ub2e4.
  const ALL = (q) => q.all().then((r) => (r && r.results) || []);
  const [gok, sok, loc, wch, cs0, pls, calls, trailRows0, rts, vs, qs, msgs0, rd, rst, sync0] = await Promise.all([
    gdOk(DB, pid),
    subOk(DB, pid, now),
    DB.prepare('SELECT la,lo,acc,t,pla,plo,plt,dn,bt,ch,hd,hdt,mt FROM loc WHERE cid=?').bind(cid).first(),
    watchOf(DB, cid, now),
    DB.prepare('SELECT sh,why,whyt FROM cst WHERE cid=?').bind(cid).first(),
    ALL(DB.prepare('SELECT id,name,la,lo,hh,mm,days FROM places WHERE cid=? ORDER BY hh,mm LIMIT ?').bind(cid, MAX_PLACES)),
    ALL(DB.prepare("SELECT id,k,t,la,lo,pl,st FROM calls WHERE cid=? AND k IN ('sos','pick') AND st IN (0,1) AND t>? ORDER BY t DESC LIMIT 2").bind(cid, now - CALL_OPEN_MS)),
    walkRows(DB, cid, now - TRAIL_MS, now + 60000),
    ALL(DB.prepare('SELECT id,t0,t1,m,sn,en FROM routes WHERE cid=? ORDER BY id DESC LIMIT ?').bind(cid, RT_KEEP)),
    DB.prepare('SELECT rv,rvt FROM devices WHERE id=?').bind(pid).first(),
    ALL(DB.prepare('SELECT k,s FROM quests WHERE cid=?').bind(cid)),
    ALL(DB.prepare('SELECT id,f,x,t FROM chat WHERE cid=? AND t>=? ORDER BY id DESC LIMIT ?').bind(cid, now - CHAT_KEEP, HUB_CHAT)),
    rdMap(DB, cid),
    DB.prepare('SELECT cl,rte,rsa,rso FROM rtst WHERE cid=?').bind(cid).first(),
    tripsSync(DB, cid, now).then(() => Promise.all([todayTrips(DB, cid, now), ALL(DB.prepare('SELECT k,x,t FROM evs WHERE cid=? AND t>=? AND k NOT IN ' + EV_HIDE + ' ORDER BY t DESC,id DESC LIMIT ?').bind(cid, now - EV_KEEP, EV_SHOW + 1))])),
  ]);
  if (!gok) return gdScreen(nm);                                   // \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \uc804\uc5d0\ub294 \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubcf4\uc5ec \uc8fc\uc9c0 \uc54a\ub294\ub2e4
  if (!sok) return payScreen(nm);                                  // s431: \uad6c\ub3c5\uc774 \uaebc\uc838 \uc788\uc73c\uba74 \ub298 \ud1b5\uacfc \u00b7 \ucf1c\uc838 \uc788\uc73c\uba74 \uad6c\ub3c5\uc790\ub9cc
  const watching = !!wch;
  const cs = cs0 || { sh: 1 };
  const trips = sync0[0], evr = sync0[1];
  const pins = [];
  const heading = loc && watching && loc.hd >= 0 && now - loc.mt < MOVE_REC_MS && now - loc.hdt < 90000 ? loc.hd : -1;       // \uc6c0\uc9c1\uc774\ub294 \uc911\uc77c \ub54c\ub9cc \uac00\ub294 \ubc29\ud5a5(\uc571\uc740 \ud654\uc0b4\ud45c\ub9cc \ub3cc\ub9b0\ub2e4)
  if (loc) pins.push({ la: loc.la, lo: loc.lo, k: 'm', l: nm, g: 'kid.' + markerKey(cid), ...(heading >= 0 ? { h: heading } : {}) });
  pls.slice(0, 9).forEach((p, i) => pins.push({ la: p.la, lo: p.lo, k: 's', n: String(i + 1), l: p.name, v: 'kp.' + p.id }));
  let cpin = -1;                                                                  // \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \uac00 \uc788\uc73c\uba74 \uadf8 \uc790\ub9ac\ub97c \uc9c0\ub3c4\uc5d0 \ucc0d\uace0 \uac70\uae30\ub85c \ub9de\ucd98\ub2e4
  for (const c of calls) if (c.st === 0 && (c.la || c.lo) && cpin < 0) { cpin = pins.length; pins.push({ la: c.la, lo: c.lo, k: 's', n: '!', l: c.k === 'sos' ? '\uae34\uae09' : '\ub370\ub9ac\ub7ec', v: 'kx.o.' + c.id }); }          // \uc544\uc9c1 \ud655\uc778 \uc804\uc778 \ud638\ucd9c\ub9cc \uc9c0\ub3c4\uc5d0 \u2014 \ub9c8\ucee4\ub97c \ub204\ub974\uba74 \ud655\uc778 \ud31d\uc5c5, '\ud655\uc778 \uc644\ub8cc'\ub97c \ub204\ub974\uba74(st 1) \ub9c8\ucee4\uac00 \uc0ac\ub77c\uc9c4\ub2e4
  const noLoc = !pins.length;
  if (noLoc) pins.push({ la: 37.5665, lo: 126.978, k: 's', n: '', l: '' });
  // \uc774\ub3d9 \uacbd\ub85c: \uc9c0\ub09c TRAIL_MS \ub3d9\uc548 \uc313\uc778 \uc810(\ucd5c\ub300 TRAIL_PTS \uac1c\ub85c \uc18e\uc74c) + \uc9c0\uae08 \uc704\uce58
  // s453 (YJ: 10\ubd84 \ub118\uac8c 50m \uc548\uc5d0 \uba38\ubb3c\uba74 \ud754\uc801\uc744 \uc9c0\uc6b0\uace0 \uc800\uc7a5): \uae38\uc744 \ub2eb\uc740 \uc815\uc9c0\uc5d0 \uba38\ubb34\ub294 \ub3d9\uc548\uc740 \ud754\uc801 \uc904\uc774 \uc5c6\uace0, \ucd9c\ubc1c\ud558\uba74 \uadf8 \ucd9c\ubc1c \uc790\ub9ac(rsa\u00b7rso)\ubd80\ud130 \uc0c8\ub85c \uadf8\ub9b0\ub2e4
  const trailRows = rst ? (rst.cl ? [] : trailRows0.filter((r) => r.t >= (rst.rte || 0))) : trailRows0;
  const trailOrigin = rst && !rst.cl && rst.rsa != null && rst.rso != null && trailRows.length && (rst.rte || 0) >= now - TRAIL_MS ? [rst.rsa, rst.rso] : null;
  const lastP = trailRows[trailRows.length - 1];
  let trail = trailRows.length ? rtThin(rtPts(trailRows, trailOrigin, loc && hav(lastP.la, lastP.lo, loc.la, loc.lo) <= (lastP.g ? RT_NEAR_M : RT_JOIN_M) ? [loc.la, loc.lo] : null, hav), TRAIL_PTS) : [];
  // \uc9c0\ub09c \uacbd\ub85c \ubcf4\uae30(s391): \ubd80\ubaa8\uac00 \uace0\ub978 \uacbd\ub85c\uac00 \uc788\uace0 10\ubd84\uc774 \uc548 \uc9c0\ub0ac\uc73c\uba74 \uc9c0\ub3c4\uc5d0 \uadf8 \uacbd\ub85c\ub97c(\ucd9c\ubc1c \u00b7 \ub3c4\ucc29 \ud540) \uadf8\ub9b0\ub2e4 \u2014 \uace0\ub974\ub294 \uac83\ub3c4 \uadf8\ub9ac\ub294 \uac83\ub3c4 \uc5d4\uc9c4, \uc571\uc740 \ubc1b\uc740 \uc120\uacfc \ud540\uc744 \uadf8\ub9b4 \ubfd0
  const rday = vs && vs.rv < 0 && vs.rvt > now - RT_VIEW_MS ? await rtDay(DB, cid, -vs.rv) : null;          // s589: \ud558\ub8e8 \ub3d9\uc548 \ub2e4\ub2cc \uae38 \ubaa8\ub450
  const rview = rday ? rday.r : vs && vs.rv > 0 && vs.rvt > now - RT_VIEW_MS ? await DB.prepare('SELECT id,t0,t1,m,sn,en,pts FROM routes WHERE id=? AND cid=?').bind(vs.rv, cid).first() : null;
  let rpts = null;
  if (rview) rpts = rday ? rday.pts : rtLoad(rview.pts, hav);
  const viewing = !!(rview && rpts && rpts.length >= 2);
  if (viewing) {
    trail = rtThin(rpts, TRAIL_PTS);
    pins.length = 0;
    if (rday) pins.push(...rday.pins);
    else {
      const z = rpts[rpts.length - 1];                                             // s589: \ucd9c\ubc1c \u00b7 \ub3c4\ucc29\uc5d0 \uc2dc\uac01\uc744 \uc4f0\uace0, \uac00\uc6b4\ub370\uc5d0\ub294 \uace0\ub974\uac8c \ub098\ub208 \uc815\uac01\ub9c8\ub2e4 \uc788\ub358 \uc790\ub9ac\ub97c \ucc0d\ub294\ub2e4
      pins.push(...rtMarks(rpts, hav, RT_MARKS).map((q) => ({ la: q.la, lo: q.lo, k: 't', n: clock(q.t), l: '' })), { la: rpts[0][0], lo: rpts[0][1], k: 'a', n: clock(rview.t0) + ' \ucd9c', l: rview.sn || '\ucd9c\ubc1c' }, { la: z[0], lo: z[1], k: 'b', n: clock(rview.t1) + ' \ub3c4', l: rview.en || '\ub3c4\ucc29' });
    }
  }
  const follow = !viewing && cpin < 0 && !!loc && !noLoc && watching && now - loc.t < 60000;                  // \uc2e4\uc2dc\uac04 \ub530\ub77c\uac00\uae30(s393): \ubcf4\ub294 \uc911\uc774\uace0 \uc704\uce58\uac00 \ubc29\uae08 \uc628 \uac83\uc77c \ub54c\ub9cc \u2014 \uc571\uc740 \uc810\uc744 \ubd80\ub4dc\ub7fd\uac8c \uc62e\uae30\uace0 \uc9c0\ub3c4\uac00 \ub530\ub77c\uac04\ub2e4
  // \ud55c \ud654\uba74\uc5d0 \uc2a4\ud06c\ub864 \uc5c6\uc774(s414): \uc704\uc5d0 \uce74\ub4dc\uac00 \uc5b9\ud788\uba74 \uadf8\ub9cc\ud07c \uc9c0\ub3c4\ub97c \uc904\uc5ec \uc544\ub798 \uce78 \ud06c\uae30\uac00 \uadf8\ub300\ub85c\uc774\uac8c \ud55c\ub2e4 \u2014 \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \uce74\ub4dc\ub294 \uac00\uc7a5 \uae09\ud55c \ud558\ub098\ub9cc(\uae34\uae09 \uc6b0\uc120, \uc544\ub2c8\uba74 \ucd5c\uadfc)
  const topCall = calls.find((c) => c.k === 'sos') || calls[0] || null;
  const mapH = Math.max(150, 250 - (topCall ? HUB_CARD_H : 0) - (kids.length > 1 ? 44 : 0));
  const head = [
    viewing ? { t: 'lth', s: nm + ' \uc9c0\ub09c \uacbd\ub85c', dot: '#8e8e93', live: false, pad: [16, 8, 16, 6] } : { t: 'lth', s: '\uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58', dot: '#111111', live: true, pad: [16, 8, 16, 6] },
    { t: 'tmap', ...lineOf(trail, viewing), live: 1, h: mapH, r: 14, pad: [12, 0, 12, 0], pts: pins, foc: viewing ? -1 : cpin >= 0 ? cpin : loc ? 0 : -1, ...(follow ? { fol: 1 } : {}), hint: viewing ? (trail.some((q) => q[2]) ? '\uc9c0\ub09c \uacbd\ub85c \u00b7 \uc120\uc774 \ub04a\uae34 \uacf3\uc740 \uc704\uce58\uac00 \uc548 \uc7a1\ud78c \uacf3\uc774\uc5d0\uc694' : '\uc9c0\ub09c \uacbd\ub85c \u00b7 \uc544\ub798 \ub2e8\ucd94\ub85c \uc2e4\uc2dc\uac04\uc73c\ub85c \ub3cc\uc544\uac00\uc694') : noLoc ? '\uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \uc544\uc9c1 \ubc1b\uc9c0 \ubabb\ud588\uc5b4\uc694' : follow ? '\ub530\ub77c\uac00\ub294 \uc911 \u00b7 3\ucd08 \uafb9 \ub204\ub974\uba74 \uc7a5\uc18c \ub4f1\ub85d' : '3\ucd08 \uafb9 \ub204\ub974\uba74 \uc7a5\uc18c \ub4f1\ub85d \u00b7 \ub450 \ubc88 \ud0ed\ud558\uba74 \uc704\uce58\ub85c', lp: 'kpl.new', fp: 40, fz: 16 },
  ];
  for (const c of topCall ? [topCall] : []) head.unshift(panel([          // s415: \ud638\ucd9c \ub0b4\uc6a9\uc740 \uac00\uc6b4\ub370 \ud31d\uc5c5\uc73c\ub85c \ub72c\ub2e4 \u2014 \ud5c8\ube0c\uc5d0\ub294 \ud55c \uc904\ub9cc \ub0a8\uaca8 \ub20c\ub7ec\uc11c \ub2e4\uc2dc \uc5f4 \uc218 \uc788\uac8c
    tx((c.k === 'sos' ? '\ud83d\udea8 ' + nm + ' \uae34\uae09 \ud638\ucd9c' : '\ud83d\ude97 ' + nm + ' \ub370\ub9ac\ub7ec \uc640 \ub2ec\ub77c\uace0 \ud574\uc694') + (c.st === 1 ? ' \u00b7 \ud655\uc778\ud568' : '') + '  \u203a', { size: 13.5, bold: true, color: 'orange', lines: 1, align: 'center' }),
  ], { pad: [12, 8, 12, 0], ip: [14, 11, 14, 11], act: call('kx.open', '', c.id) }));
  const body = [];
  if (viewing) body.push(panel([
    tx(rday ? rday.title : rtTitle(rview, now), { size: 13, bold: true, lines: 1 }),
    tx(rday ? rday.sub : rtSub(rview), { size: 11.5, color: 'sub', lines: 1, pad: [0, 3, 0, 8] }),
    { t: 'row', gap: 8, kids: [btn('\uc2e4\uc2dc\uac04\uc73c\ub85c \ub3cc\uc544\uac00\uae30', call('kr.live'), { fill: 'card2', tc: 'text', line: 'border', h: 38, size: 12.5 }), btn('\ub2e4\ub978 \uacbd\ub85c \ubcf4\uae30', call('kr.open'), { fill: 'card2', tc: 'text', line: 'border', h: 38, size: 12.5 })] },
  ], { pad: [12, 10, 12, 0] }));
  if (kids.length > 1) body.push({ t: 'chips', pad: [12, 8, 12, 0], items: kids.map((k) => ({ label: nmOf(k), on: k.cid === cid, act: call('kc.' + k.cid) })) });
  // \ubb50\ud558\ub2c8?: \uc9c0\uae08 \uc0c1\ud0dc \ud55c\ub450 \uc904 + \ud65c\ub3d9 \uae30\ub85d(\ucc44\ud305\ucc98\ub7fc \uc544\ub798\ub85c \uac08\uc218\ub85d \ucd5c\uadfc \u2014 \uc9c0\ub09c \uc77c\uc740 '\uc9c0\ub09c \ud65c\ub3d9 \ubcf4\uae30'\ub85c \uc62c\ub824 \ubcf8\ub2e4)
  const lines = alertLines(nm, pls, trips, loc, now);
  if (loc && cs.sh === 0) lines.unshift({ tone: 'warn', s: nm + '\uac00 \uc704\uce58 \uacf5\uc720\ub97c \uaed0\uc5b4\uc694 \u00b7 \ub9c8\uc9c0\ub9c9 ' + clock(loc.t) });          // \uc548\uc804 \uc54c\ub9bc(s392): \uc704\uce58\uac00 \uc548 \uc624\ub294 \uc774\uc720\ub97c \ud654\uba74\uc5d0\uc11c\ub3c4 \ubc14\ub85c \uc54c\ub824 \uc900\ub2e4
  else if (whyCut(cs, loc) || (cs.why === 'bg' && loc && now - loc.t >= STALE_MS)) lines.unshift({ tone: 'warn', s: nm + ' ' + LOC_WHY[cs.why] + (loc ? ' \u00b7 \ub9c8\uc9c0\ub9c9 ' + clock(loc.t) : '') });          // s588: \uae4c\ub2ed\uc744 \uc54c\uba74 \uae4c\ub2ed\uc744 \ub9d0\ud55c\ub2e4('\uc571 \uc0ac\uc6a9 \uc911\uc5d0\ub9cc'\uc740 \uc2e4\uc81c\ub85c \ub04a\uacbc\uc744 \ub54c\ub9cc)
  else if (loc && now - loc.t >= STALE_MS) lines.unshift({ tone: 'warn', s: '\uc704\uce58\uac00 ' + ago(now - loc.t).replace(' \uc804', '') + ' \ub3d9\uc548 \ub4e4\uc5b4\uc624\uc9c0 \uc54a\uc544\uc694 \u00b7 \ub9c8\uc9c0\ub9c9 ' + clock(loc.t) });
  { const me = await DB.prepare('SELECT ft,fo,t FROM devices WHERE id=?').bind(pid).first(); if (me && (me.fo || (!me.ft && now - me.t > 60000))) lines.unshift({ tone: 'warn', s: '\uc774 \ud3f0\uc740 \uc54c\ub9bc\uc744 \ubc1b\uc744 \uc218 \uc5c6\uc5b4\uc694 \u00b7 \ud734\ub300\ud3f0 \uc124\uc815\uc5d0\uc11c \uae38\ub3d9\ubb34 \uc54c\ub9bc\uc744 \ucf1c \uc8fc\uc138\uc694' }); }          // s542: \uc54c\ub9bc \ud1a0\ud070\uc774 \uc5c6\ub294 \ubd80\ubaa8\ub294 \uae34\uae09 \ud638\ucd9c\ub3c4 \ubabb \ubc1b\ub294\ub2e4 \u2014 \ud654\uba74\uc5d0\uc11c\ub77c\ub3c4 \uc54c\ub9b0\ub2e4
  if (loc && loc.bt >= 0 && loc.bt <= BATT_LOW && !loc.ch && now - loc.t < 30 * 60000) lines.unshift({ tone: 'warn', s: nm + ' \ud3f0 \ubc30\ud130\ub9ac ' + loc.bt + '%' });
  const st = [];                                                                   // \uc0c1\ud0dc \uae00: {s, bold, color, size} \u2014 \uce78\uc5d0\ub294 \uc815\ud655\ud788 2\uc904(\ud55c \uc904\uc529 \u00b7 \uae38\uba74 \u2026 \uc73c\ub85c \uc904\uc784), 3\uc9f8 \uc904\ubd80\ud130\ub294 \uc544\ub798 \ubaa9\ub85d \ub9e8 \uc704 \uc904\ub85c \ub118\uae34\ub2e4
  if (!loc) {
    st.push({ s: nm + '\uc758 \uc704\uce58\ub97c \uc544\uc9c1 \ubc1b\uc9c0 \ubabb\ud588\uc5b4\uc694', size: 13, bold: true, color: 'text' });
    if (!whyCut(cs, loc) && (locAskAt.get(cid) || 0) > now - LOC_ASK_GAP) st.push({ s: '\uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 \uc704\uce58\ub97c \uc694\uccad\ud588\uc5b4\uc694 \u00b7 \uace7 \ub098\ud0c0\ub098\uc694', size: 11.5, bold: false, color: 'sub' });
  }
  else if (!lines.length) st.push({ s: locHead(nm, loc, now), size: 13, bold: true, color: 'text' }, { s: pls.length ? '\uc624\ub298\uc740 \ub3c4\ucc29\ud574\uc57c \ud560 \uc7a5\uc18c\uac00 \uc5c6\uc5b4\uc694' : '\uc7a5\uc18c\ub97c \ub4f1\ub85d\ud558\uba74 \ub3c4\ucc29 \uc5ec\ubd80\ub97c \uc54c\ub824 \ub4dc\ub824\uc694', size: 11.5, bold: false, color: 'sub' });
  for (const l of lines) st.push({ s: l.s, size: 13, bold: true, color: l.tone === 'warn' ? 'orange' : l.tone === 'ok' ? 'gold' : 'text' });
  const al = st.slice(0, 2).map((x, i) => tx(x.s, { size: x.size, bold: x.bold, color: x.color, lines: 1, pad: [0, i ? 4 : 0, 0, 0] }));
  while (al.length < 2) al.push(tx('\u00a0', { size: 11.5, lines: 1, pad: [0, 4, 0, 0] }));        // \ud56d\uc0c1 2\uc904 \u2014 \uae00\uc774 \uc801\uc5b4\ub3c4 \uce78 \ub192\uc774\uac00 \uac19\ub2e4
  const evs = evr.slice(0, EV_SHOW).reverse();                                   // \uc544\ub798\ub85c \uac08\uc218\ub85d \ucd5c\uadfc
  // \ud65c\ub3d9 \uce78: \ub298 \uc0c1\ud0dc 2\uc904 + \ud65c\ub3d9 EV_VIS \uc904\uc774 \ubcf4\uc778\ub2e4(\uae00\uc774 \uc801\uc73c\uba74 \ube48 \uc904\ub85c \ucc44\uc6cc \uac19\uc740 \ub192\uc774) \u00b7 \ub354 \uc788\uc73c\uba74 \uce78 \uc548\uc5d0\uc11c \uc704\uc544\ub798\ub85c \ubc00\uc5b4 \uc9c0\ub09c \ud65c\ub3d9\uc744 \ubcf8\ub2e4(\ucc98\uc74c\uc5d4 \ub9e8 \uc544\ub798 = \uac00\uc7a5 \ucd5c\uadfc)
  const rows = st.slice(2).map((x) => ({ a: x.s })).concat(evs.map((e, i) => ({ a: evWhen(e.t, now) + '  ' + evText(e, nm), on: i === evs.length - 1, act: call('kd.open') })));
  if (!evs.length) rows.push({ a: '\uc544\uc9c1 \ud65c\ub3d9\uc774 \uc5c6\uc5b4\uc694. \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\uac00 \ucf1c\uc838 \uc788\uc73c\uba74 \uc5ec\uae30\uc5d0 \ub098\ud0c0\ub098\uc694', on: true });
  while (rows.length < EV_VIS) rows.unshift({ a: '\u00a0' });
  const fk = [{ t: 'pickl', key: 'kev' + cid, plain: true, h: 21, vis: EV_VIS, size: 12.5, pad: [0, 8, 0, 0], rows }];
  body.push({ t: 'lth', s: nm + ' \ubb50\ud558\ub2c8?', dot: '#ff3b30', live: true, pad: [16, 12, 16, 0] });
  const regBtn = { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('+ \uc7a5\uc18c \ub4f1\ub85d', call('kpg.open', cid), { fill: 'card2', tc: 'text', line: 'border', h: 36, size: 12.5 }), btn('\ub4f1\ub85d\ud55c \uc7a5\uc18c' + (pls.length ? ' ' + pls.length : ''), call('kps.open', cid), { fill: 'card2', tc: 'text', line: 'border', h: 36, size: 12.5 }), btn('\uc9c0\ub09c \uacbd\ub85c' + (rts.length ? ' ' + rts.length : ''), call('kr.open'), { fill: 'card2', tc: 'text', line: 'border', h: 36, size: 12.5 })] };          // \uc67c\ucabd = \uc0c8 \uc7a5\uc18c \ub4f1\ub85d \ud31d\uc5c5 \u00b7 \uc624\ub978\ucabd = \ub4f1\ub85d\ud55c \uc7a5\uc18c \ubaa9\ub85d \ud31d\uc5c5(s401)
  body.push(panel(al.concat(fk, [regBtn]), { pad: [12, 1, 12, 0], fill: lines.some((l) => l.tone === 'warn') ? 'card2' : 'card' }));
  // \ud018\uc2a4\ud2b8(\ub178\ub780 \uc810)
  const nc = qs.filter((q) => q.k === 'c').length, np = qs.length - nc, wait = qs.filter((q) => (q.k === 'c' && q.s === QS_REP) || (q.k === 'p' && (q.s === QS_WAIT || q.s === QS_ON))).length;
  body.push({ t: 'lth', s: '\ud018\uc2a4\ud2b8', dot: '#f5b800', live: true, pad: [16, 12, 16, 0] });
  body.push(panel([
    { t: 'row', gap: 8, kids: [btn('\uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 ' + nc, call('kq.open', cid, 'c'), { fill: 'card2', tc: 'text', line: 'border', h: 40, size: 12.5 }), btn('\ubd80\ubaa8\ub2d8 \ubbf8\uc158 ' + np, call('kq.open', cid, 'p'), { fill: 'card2', tc: 'text', line: 'border', h: 40, size: 12.5 })] },
    tx('\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + cur.stars + (wait ? ' \u00b7 \ub0b4\uac00 \ud560 \uc77c ' + wait + '\uac1c' : ''), { size: 13, bold: true, color: wait ? 'orange' : 'gold', lines: 1, pad: [0, 8, 0, 6] }),
    { t: 'navrow', title: '\ubbf8\uc158 \ubcf4\ub0b4\uae30 \u00b7 \ud655\uc778\ud558\uae30', sub: wait ? '\ucc98\ub9ac\ud560 \uc77c ' + wait : '', act: call('kq.open', cid, 'c'), size: 13, vp: 8 },
  ], { pad: [12, 1, 12, 0] }));
  // \uc9c0\ub09c \uacbd\ub85c(s391): 30\ubd84 \ub118\uac8c \uba38\ubb3c \ub54c\ub9c8\ub2e4 \uadf8 \uc804\uae4c\uc9c0\uc758 \uae38\uc774 \uc800\uc7a5\ub41c\ub2e4 \u2014 \uac00\uc871\uad6c\uc131\uc6d0\ub2f9 RT_KEEP \uac1c. \ubaa9\ub85d\uc740 \uc704 '\uc9c0\ub09c \uacbd\ub85c' \ub2e8\ucd94\uc758 \ud31d\uc5c5(rtSheet)\uc5d0\uc11c \ubcf8\ub2e4(s413: \uc904 \u2192 \ub2e8\ucd94)
  // \ub4f1\ub85d\ud55c \uc7a5\uc18c\ub294 \uc704 \uc624\ub978\ucabd \ub2e8\ucd94\uc758 \ud31d\uc5c5(placesSheet)\uc5d0\uc11c \ubcf8\ub2e4
  // \ucd5c\uadfc \uc774\ub3d9 \uae30\ub85d\uc740 '\uc9c0\ub09c \uacbd\ub85c' \ud31d\uc5c5(rtSheet)\uc73c\ub85c \uc62e\uacbc\ub2e4(s414: \ud5c8\ube0c\ub294 \ud55c \ud654\uba74\uc5d0 \uc2a4\ud06c\ub864 \uc5c6\uc774 \u2014 \uce78 \ud06c\uae30\uac00 \uae00 \uc218\uc5d0 \ub530\ub77c \ub2ec\ub77c\uc9c0\uc9c0 \uc54a\uac8c)
  // \uac00\uc871 \uc2e4\uc2dc\uac04 \ub300\ud654(\ud30c\ub780 \uc810): \uc81c\ubaa9\uc740 \ub124\ubaa8\uce78 \ubc16(\uc704)\uc5d0 \u2014 \ub124\ubaa8\uce78 \uc548\uc740 \uc704\uac00 \ub300\ud654 \ub0b4\uc6a9(\ub0a8\ub294 \uc138\ub85c\ub97c \ucc98\uc74c\ubd80\ud130 \ub2e4 \ucc28\uc9c0 \u00b7 \uc544\ub798\uac00 \ucd5c\uadfc \u00b7 \uc9c0\ub09c \uae00\uc740 \uce78 \uc548\uc5d0\uc11c\ub9cc \ubc00\uc5b4 \ubd04), \ub9e8 \uc544\ub798\uac00 \uc785\ub825\uc904. \ubc15\uc2a4\ub97c \ub204\ub974\uba74 \uc804\uccb4 \ub300\ud654 \ud31d\uc5c5
  const msgs = msgs0.reverse();
  const ck = [{ t: 'spacer', h: 0, ffill: 1, fk: 3, fdh: 42, ffmax: CHAT_BOX }];          // \ub0a8\ub294 \uc138\ub85c\ub97c \uba54\uc6b0\ub294 \ube48\uce78 \u2014 \uae00\uc740 \uc544\ub798(\ucd5c\uc2e0)\uc5d0 \ubd99\uace0 \uc704\ub85c \uacfc\uac70
  if (!msgs.length) ck.push(tx('\uc544\uc9c1 \ub300\ud654\uac00 \uc5c6\uc5b4\uc694. ' + nm + '\uc5d0\uac8c \uba3c\uc800 \ub9d0\uc744 \uac78\uc5b4 \ubcf4\uc138\uc694', { size: 12, color: 'sub', pad: [2, 6, 2, 2] }));
  msgs.forEach((m, i) => ck.push(Object.assign({ t: 'msg', s: m.x, mine: m.f === 'p', nick: m.f === 'p' ? '' : nm, time: clock(m.t), pad: [0, 4, 0, 0], fd: i + 1 }, m.f === 'p' && m.id > rd.c ? { un: true } : {})));
  ck.push({ t: 'inbar', key: 'khc', hint: '\uba54\uc2dc\uc9c0\ub97c \uc785\ub825\ud574\uc694', btn: '\ubcf4\ub0b4\uae30', act: call('kh.say', cid), pad: [0, 8, 0, 0], maxlen: 100 });
  const foot = [
    { t: 'lth', s: '\uac00\uc871 \uc2e4\uc2dc\uac04 \ub300\ud654', dot: '#2f7cf6', live: true, pad: [16, 8, 16, 0] },
    panel(ck, { pad: [10, 0, 10, 6], ip: [12, 8, 12, 4], fill: 'card', line: 'border', r: 16, act: call('kc.open') })      // \ubc15\uc2a4\ub97c \ub204\ub974\uba74 \uc804\uccb4 \ub300\ud654 \ud31d\uc5c5(\uc704\uc544\ub798\ub85c \ubc00\uc5b4 \ubd04)
  ];
  // \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5ec\ub7ff\uc774\uba74 \uc88c\uc6b0\ub85c \ubc00\uc5b4 \ub2e4\uc74c\u00b7\uc774\uc804 \uac00\uc871\uad6c\uc131\uc6d0\uc73c\ub85c(\ub05d\uc5d0\uc11c \ucc98\uc74c\uc73c\ub85c \ub3c8\ub2e4) \u2014 \uc5b4\ub290 \uac00\uc871\uad6c\uc131\uc6d0\uc73c\ub85c \uac08\uc9c0\ub294 \uc5d4\uc9c4\uc774 \uc815\ud574 sw \uc5d0 \ub2f4\uace0, \uc571\uc740 \uadf8 \ud589\ub3d9(kc.<cid>)\uc744 \uadf8\ub300\ub85c \ubcf4\ub0b8\ub2e4. \uc9c0\ub3c4\u00b7'OO \ubb50\ud558\ub2c8?'\u00b7\ud018\uc2a4\ud2b8\u00b7\ub300\ud654\uac00 \ubaa8\ub450 \uadf8 \uac00\uc871\uad6c\uc131\uc6d0 \uac83\uc73c\ub85c \uc0c8\ub85c \uc628\ub2e4.
  const ki = Math.max(0, kids.findIndex((k) => k.cid === cid)), nk = kids.length;
  const sw = nk > 1 ? { k: cid, l: call('kc.' + kids[(ki + 1) % nk].cid), r: call('kc.' + kids[(ki - 1 + nk) % nk].cid) } : null;
  return scr('kids', head, body, Object.assign({ foot, fl: false }, sw ? { sw } : {}));
}

/** \ucd5c\uadfc \uc774\ub3d9 \uae30\ub85d(\ucd9c\ubc1c \u00b7 \ub3c4\ucc29 4\uac74) \uae00 \uc904 \u2014 \uc5c6\uc73c\uba74 \ube48 \ubc30\uc5f4. */
async function histLines(DB, cid) {
  const hist = (await DB.prepare('SELECT t.day day,t.st st,t.tn tn,t.td td,t.ta ta,t.tc tc,p.name name FROM trips t JOIN places p ON p.id=t.pl WHERE t.cid=? AND t.td>0 ORDER BY t.td DESC LIMIT 4').bind(cid).all()).results || [];
  if (!hist.length) return [];
  const k = [tx('\ucd5c\uadfc \uc774\ub3d9 \uae30\ub85d', { size: 12, bold: true, color: 'sub', pad: [0, 0, 0, 4] })];
  for (const h of hist) {
    const dd = String(h.day).slice(4, 6) * 1 + '/' + String(h.day).slice(6) * 1;
    k.push(tx(dd + ' ' + h.name + ' \u00b7 ' + clock(h.td) + ' \ucd9c\ubc1c' + (h.tc ? ' \u2192 ' + clock(h.tc) + ' \ub3c4\ucc29 (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' : h.ta ? ' \u2192 ' + clock(h.ta) + ' \ub3c4\ucc29(\ubbf8\ud655\uc778)' : ' \u2192 \ub3c4\ucc29 \uc804'), { size: 12, color: h.tc ? 'text' : 'sub', pad: [0, 2, 0, 2] }));
  }
  return k;
}
/** \uc9c0\ub09c \uacbd\ub85c \uc904 \uae00: '11/03 06:20 \u2192 06:48 \u00b7 3.2km' (\uac19\uc740 \ub0a0\uc774\uba74 \ub0a0\uc9dc \uc0dd\ub7b5) */
function rtTitle(r, now) { return evWhen(r.t0, now) + ' \u2192 ' + clock(r.t1) + ' \u00b7 ' + fmtDist(r.m); }
function rtSub(r) { const mi = Math.max(1, Math.round((r.t1 - r.t0) / 60000)); return (r.sn || '\ucd9c\ubc1c') + ' \u2192 ' + (r.en || '\ub3c4\ucc29') + ' \u00b7 ' + (mi >= 60 ? Math.floor(mi / 60) + '\uc2dc\uac04 ' + (mi % 60 ? mi % 60 + '\ubd84' : '') : mi + '\ubd84'); }
const dsOf = (t) => kstParts(t).ds, dayName = (ds, now) => (ds === dsOf(now) ? '\uc624\ub298' : ds === dsOf(now - DAY) ? '\uc5b4\uc81c' : +String(ds).slice(4, 6) + '\uc6d4 ' + +String(ds).slice(6) + '\uc77c ' + WD[(new Date(Date.UTC(+String(ds).slice(0, 4), +String(ds).slice(4, 6) - 1, +String(ds).slice(6))).getUTCDay() + 6) % 7] + '\uc694\uc77c');
/** s589: \ud558\ub8e8 \ub3d9\uc548 \ub2e4\ub2cc \uae38\uc744 \ubaa8\ub450 \uc774\uc740 \uac83(\uae38\uacfc \uae38 \uc0ac\uc774\ub294 \ub04a\uc5b4 \ub454\ub2e4). \uc5c6\uc73c\uba74 null */
async function rtDay(DB, cid, ds) {
  const rows = ((await DB.prepare('SELECT id,t0,t1,m,sn,en,pts FROM routes WHERE cid=? ORDER BY t0 ASC,id ASC').bind(cid).all()).results || []).filter((r) => dsOf(r.t0) === ds);
  const pts = [], pins = []; let m = 0;
  for (const r of rows) {
    const p = rtLoad(r.pts, hav); if (!p || p.length < 2) continue;
    m += r.m; p.forEach((q, i) => pts.push(i || !pts.length ? q : q.length > 3 ? [q[0], q[1], 1, q[3]] : [q[0], q[1], 1]));
    const z = p[p.length - 1];
    if (!pins.length) pins.push({ la: p[0][0], lo: p[0][1], k: 'a', n: clock(r.t0) + ' \ucd9c', l: r.sn || '\ucd9c\ubc1c' });
    if (pins.length < 20) pins.push({ la: z[0], lo: z[1], k: 't', n: clock(r.t1), l: r.en || '' });
  }
  if (pts.length < 2) return null;
  Object.assign(pins[pins.length - 1], { k: 'b', n: pins[pins.length - 1].n + ' \ub3c4' });
  const a = rows[0], z = rows[rows.length - 1];
  return { r: { id: -ds, t0: a.t0, t1: z.t1, m, sn: a.sn, en: z.en }, pts, pins, title: dayName(ds, Date.now()) + ' \ud558\ub8e8 \u00b7 \uacbd\ub85c ' + rows.length + '\uac1c \u00b7 ' + fmtDist(m), sub: clock(a.t0) + ' ' + (a.sn || '\ucd9c\ubc1c') + ' \u2192 ' + clock(z.t1) + ' ' + (z.en || '\ub3c4\ucc29') };
}
/** \uc9c0\ub09c \uacbd\ub85c \ubaa9\ub85d \ud31d\uc5c5(\ucd5c\uc2e0\uc774 \uc704 \u00b7 s589 \ub0a0\uc9dc\ubcc4) \u2014 \ub204\ub974\uba74 \uc9c0\ub3c4\uc5d0 \uadf8 \uacbd\ub85c\uac00 \uadf8\ub824\uc9c4\ub2e4 */
async function rtSheet(DB, pid, cid, now, notice) {
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid), nm = nmOf(cur);
  const rows = (await DB.prepare('SELECT id,t0,t1,m,sn,en FROM routes WHERE cid=? ORDER BY id DESC LIMIT ?').bind(cid, RT_KEEP).all()).results || [];
  const body = [tx(nm + ' \uc9c0\ub09c \uacbd\ub85c', { size: 15, bold: true, pad: [16, 14, 16, 4] }), tx('\ud55c \uacf3\uc5d0 10\ubd84 \ub118\uac8c \uba38\ubb3c\uba74 \uadf8 \uc804\uae4c\uc9c0\uc758 \uae38\uc774 \uc800\uc7a5\ub3fc\uc694 \u00b7 7\uc77c \ub3d9\uc548 \ubcfc \uc218 \uc788\uc5b4\uc694 \u00b7 ' + RT_MIN_M + 'm \ubbf8\ub9cc\uc740 \uc800\uc7a5\ud558\uc9c0 \uc54a\uc544\uc694', { size: 11, color: 'sub', pad: [16, 0, 16, 8] })];
  if (notice) body.push(tx(notice, { size: 12, bold: true, color: 'orange', pad: [16, 0, 16, 6] }));
  if (!rows.length) body.push(tx('\uc544\uc9c1 \uc800\uc7a5\ub41c \uacbd\ub85c\uac00 \uc5c6\uc5b4\uc694', { size: 12.5, color: 'sub', pad: [16, 12, 16, 12] }));
  const days = new Map(); for (const r of rows.sort((x, y) => y.t0 - x.t0)) { const k = dsOf(r.t0); if (!days.has(k)) days.set(k, []); days.get(k).push(r); }
  for (const [ds, rs] of days) {
    body.push(tx(dayName(ds, now) + ' \u00b7 ' + rs.length + '\uac1c', { size: 12.5, bold: true, pad: [16, 10, 16, 4] }));
    const li = rs.map((r) => ({ t: 'navrow', title: clock(r.t0) + ' \u2192 ' + clock(r.t1) + ' \u00b7 ' + fmtDist(r.m), sub: rtSub(r), act: call('kr.' + r.id), size: 13, vp: 8 }));
    if (rs.length > 1) li.unshift({ t: 'navrow', title: '\ud558\ub8e8 \ub3d9\uc548 \ub2e4\ub2cc \uae38 \ubaa8\ub450 \ubcf4\uae30', sub: fmtDist(rs.reduce((m, r) => m + r.m, 0)), act: call('kr.d' + ds), size: 13, vp: 8 });
    body.push(panel(li, { pad: [12, 0, 12, 0], ip: [14, 6, 14, 6] }));
  }
  const hk = await histLines(DB, cid);
  if (hk.length) body.push(panel(hk, { pad: [12, 8, 12, 0] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  return scr('kidrt', [], body, { dlg: dlg() });
}

/** \ud65c\ub3d9 \uae30\ub85d \uc804\uccb4(\uc704\uac00 \uc624\ub798\ub41c \uac83, \uc544\ub798\uac00 \ucd5c\uadfc) */
async function evSheet(DB, pid, cid, now) {
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid), nm = nmOf(cur);
  const rows = ((await DB.prepare('SELECT k,x,t FROM evs WHERE cid=? AND t>=? AND k NOT IN ' + EV_HIDE + ' ORDER BY t DESC,id DESC LIMIT ?').bind(cid, now - EV_KEEP, MAX_EV).all()).results || []).reverse();
  const body = [tx(nm + ' \ud65c\ub3d9 \uae30\ub85d', { size: 15, bold: true, pad: [16, 14, 16, 4] }), tx('\ucd5c\uadfc 3\uc77c \u00b7 \uc544\ub798\ub85c \uac08\uc218\ub85d \ucd5c\uadfc\uc774\uc5d0\uc694', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (!rows.length) body.push(tx('\uc544\uc9c1 \ud65c\ub3d9\uc774 \uc5c6\uc5b4\uc694', { size: 12.5, color: 'sub', pad: [16, 12, 16, 12] }));
  rows.forEach((e) => body.push(tx(evWhen(e.t, now) + '  ' + evText(e, nm), { size: 12.5, pad: [16, 4, 16, 0] })));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  return scr('kidev', [], body, { dlg: dlg() });
}

async function chatSheet(DB, pid, cid, now) {
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid);
  const rows = (await DB.prepare('SELECT id,f,x,t FROM chat WHERE cid=? AND t>=? ORDER BY id DESC LIMIT 40').bind(cid, now - CHAT_KEEP).all()).results || [];
  const rd = await rdMap(DB, cid);
  const body = [tx(nmOf(cur) + '\uc640\uc758 \uac00\uc871 \ub300\ud654', { size: 15, bold: true, pad: [16, 14, 16, 4] }), tx('\uae00\uc790\ub9cc \ubcf4\ub0bc \uc218 \uc788\uc5b4\uc694. \ub300\ud654\ub294 7\uc77c\uc774 \uc9c0\ub098\uba74 \uc9c0\uc6cc\uc838\uc694.', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (!rows.length) body.push(tx('\uc544\uc9c1 \ub300\ud654\uac00 \uc5c6\uc5b4\uc694. \uba3c\uc800 \ub9d0\uc744 \uac78\uc5b4 \ubcf4\uc138\uc694.', { size: 12.5, color: 'sub', pad: [16, 12, 16, 12] }));
  rows.slice().reverse().forEach((m) => body.push(Object.assign({ t: 'msg', s: m.x, mine: m.f === 'p', nick: m.f === 'p' ? '' : nmOf(cur), time: clock(m.t), pad: [12, 4, 12, 0] }, m.f === 'p' && m.id > rd.c ? { un: true } : {})));
  const foot = [{ t: 'inbar', key: 'kct', hint: '\uba54\uc2dc\uc9c0\ub97c \uc785\ub825\ud574\uc694', btn: '\ubcf4\ub0b4\uae30', act: call('kc.send', cid), pad: [12, 8, 12, 12], maxlen: 100 }];
  return scr('kidchat', [], body, { foot, anchor: 'bottom', dlg: dlg() });      // \uc544\ub798\uc5d0\uc11c \uc62c\ub77c\uc624\ub294 \ud31d\uc5c5: \ub300\ud654\ub294 \uc544\ub798\ub85c \uac08\uc218\ub85d \ucd5c\uadfc, \uc785\ub825\uc904\uc740 \ub9e8 \uc544\ub798\uc5d0 \ubd99\ub294\ub2e4
}

/** \ucee4\ubba4\ub2c8\ud2f0 \ub9e8 \uc55e '\uac00\uc871\ub300\ud654' \uce78(\uae38\ub3d9\ubb34 \ud655\uc778 \ud31d\uc5c5\uc774 \uc544\ub2c8\ub77c \ucee4\ubba4\ub2c8\ud2f0 \ud654\uba74 \ubcf8\ubb38): \ub9d0\ud48d\uc120\uc740 \uc704\uc5d0\uc11c \uc544\ub798\ub85c, \uc785\ub825\uc904\uc740 \uc544\ub798\uc5d0 \ubd99\ub294\ub2e4 */
async function famScreen(DB, pid, cid, now) {
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid);
  const rows = (await DB.prepare('SELECT id,f,x,t FROM chat WHERE cid=? AND t>=? ORDER BY id DESC LIMIT 60').bind(cid, now - CHAT_KEEP).all()).results || [];
  const rd = await rdMap(DB, cid);
  const body = [tx(nmOf(cur) + '\uc640\uc758 \uac00\uc871\ub300\ud654 \u00b7 \uae00\uc790\ub9cc, 7\uc77c \ub4a4 \uc9c0\uc6cc\uc838\uc694', { size: 11, color: 'sub', pad: [16, 10, 16, 4] })];
  if (!rows.length) body.push(tx('\uc544\uc9c1 \ub300\ud654\uac00 \uc5c6\uc5b4\uc694. ' + nmOf(cur) + '\uc5d0\uac8c \uba3c\uc800 \ub9d0\uc744 \uac78\uc5b4 \ubcf4\uc138\uc694.', { size: 12.5, color: 'sub', pad: [16, 28, 16, 12], align: 'center' }));
  rows.slice().reverse().forEach((m) => body.push(Object.assign({ t: 'msg', s: m.x, mine: m.f === 'p', nick: m.f === 'p' ? '' : nmOf(cur), time: clock(m.t), pad: [12, 4, 12, 0] }, m.f === 'p' && m.id > rd.c ? { un: true } : {})));
  const foot = [{ t: 'inbar', key: 'kct', hint: '\uba54\uc2dc\uc9c0\ub97c \uc785\ub825\ud574\uc694', btn: '\ubcf4\ub0b4\uae30', act: call('kf.send', cid), pad: [12, 8, 12, 10], maxlen: 100 }];
  return scr('kidfam', [], body, { foot, anchor: 'bottom' });
}

async function questSheet(DB, pid, cid, qt) {
  const cur = (await childrenOf(DB, pid)).find((k) => k.cid === cid);
  const rows = (await DB.prepare('SELECT id,k,x,s,pt FROM quests WHERE cid=? ORDER BY t DESC LIMIT ?').bind(cid, MAX_QUEST).all()).results || [];
  const star = await starsOf(DB, cid);
  const tab = qt === 'p' ? 'p' : 'c';
  const cRows = rows.filter((q) => q.k !== 'p'), pRows = rows.filter((q) => q.k === 'p');
  const nc = cRows.length, np = pRows.length;
  // \uc0c1\ud0dc(s): 0 \ub300\uae30 \u00b7 1 \uc2b9\ub099(\uc9c4\ud589 \uc911) \u00b7 2 \uc644\ub8cc \ubcf4\uace0(\ud655\uc778 \ub300\uae30) \u00b7 3 \uc885\ub8cc \u00b7 4 \uac70\uc808 \u2014 \uc790\uc138\ud55c \ud750\ub984\uc740 SEND_COST \uc704\uc758 \uc124\uba85
  const list = tab === 'c' ? cRows : pRows;
  const doneN = list.filter((q) => q.s === QS_DONE).length, ingN = list.filter((q) => q.s < QS_DONE).length;
  // \uc81c\ubaa9 \u00b7 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \u00b7 \uc54c\uc57d(\uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 / \ubd80\ubaa8\ub2d8 \ubbf8\uc158)\uc740 \uace0\uc815 \uba38\ub9ac \u2014 \uc88c\uc6b0\ub85c \ubc00\uc5b4\ub3c4 \uc548 \uc6c0\uc9c1\uc774\uace0 \uace0\ub978 \uc54c\uc57d \uc0c9\ub9cc \ubc14\ub010\ub2e4. \uadf8 \uc544\ub798(body)\ub9cc \ubc00\ub9b0\ub2e4.
  const head = [tx(nmOf(cur) + '\uc758 \ubbf8\uc158', { size: 15, bold: true, pad: [16, 14, 16, 2] }), tx('\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + star, { size: 12, bold: true, color: 'gold', pad: [16, 0, 16, 6] }),
    { t: 'chips', pad: [12, 4, 12, 4], items: [{ label: '\uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 ' + nc, on: tab === 'c', act: call('kq.tab', cid, 'c') }, { label: '\ubd80\ubaa8\ub2d8 \ubbf8\uc158 ' + np, on: tab === 'p', act: call('kq.tab', cid, 'p') }] }];
  const body = [
    tx(tab === 'c' ? '\ubd80\ubaa8\ub2d8\uc774 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc900 \ubbf8\uc158\uc774\uc5d0\uc694. \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc2b9\ub099\ud558\uace0 \ud574\ub0b8 \ub4a4 \uc644\ub8cc\ub97c \ub204\ub974\uba74, \ud655\uc778\uc744 \ub20c\ub7ec \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\ub97c \uc8fc\uc138\uc694.' : '\uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubd80\ubaa8\ub2d8\uaed8 \ubcf4\ub0b8 \ubbf8\uc158\uc774\uc5d0\uc694(\ud55c \ubc88\uc5d0 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + SEND_COST + '). \uc2b9\ub099\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 ' + SEND_COST + ' \ucc28\uac10\ub418\uace0, \ub05d\ub0b8 \ub4a4 \uc644\ub8cc\ub97c \ub204\ub974\uba74 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud574\uc694.', { size: 11, color: 'sub', pad: [16, 8, 16, 0] }),
    tx((tab === 'c' ? '\uc624\ub978\ucabd \ubd80\ubaa8\ub2d8 \ubbf8\uc158' : '\uc67c\ucabd \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158') + '\uc73c\ub85c \ud654\uba74\uc744 \ubc00\uc5b4\uc11c \ub118\uae38 \uc218 \uc788\uc5b4\uc694', { size: 10.5, color: 'sub', pad: [16, 2, 16, 4] }),
    tx('\uc9c4\ud589 \uc911 ' + ingN + ' \u00b7 \uc644\ub8cc ' + doneN, { size: 12.5, bold: true, color: ingN ? 'orange' : 'gold', pad: [16, 4, 16, 2] })];
  if (tab === 'c') {
    body.push(panel([tx('\uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \ubbf8\uc158 \ubcf4\ub0b4\uae30', { size: 12, bold: true, color: 'sub', pad: [0, 0, 0, 6] }), { t: 'field', key: 'kqx', hint: '\uc608) \ubc29 \uc815\ub9ac\ud558\uae30', maxlen: 60, h: 42 },
      tx('\ud574\ub0c8\uc744 \ub54c \ubc1b\ub294 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8', { size: 11.5, color: 'sub', pad: [0, 8, 0, 4] }),
      { t: 'row', gap: 6, kids: [1, 2, 3, 4, 5].map((n) => btn(String(n), call('kq.pt', cid, String(n)), Object.assign({ h: 38 }, n === 1 ? gold : { fill: 'card2', tc: 'text', line: 'border' }))) },
      tx('\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\ub97c \uace0\ub974\uace0 \uc544\ub798 \ud655\uc778\uc744 \ub20c\ub7ec\uc57c \ubcf4\ub0b4\uc838\uc694', { size: 10.5, color: 'sub', pad: [0, 6, 0, 8] }),
      btn('\ud655\uc778', call('kq.send', cid, '1'), Object.assign({ h: 42 }, gold))], { pad: [12, 8, 12, 0] }));
  }
  for (const q of list) {
    const k = [tx(q.x, { size: 13.5, bold: true })], p = q.pt || 1;
    const line = (txt, color, bold) => k.push(tx(txt, { size: 11.5, color, bold: !!bold, pad: [0, 4, 0, 4] }));
    if (tab === 'c') {
      if (q.s === QS_WAIT) line('\ub300\uae30 \uc911 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc2b9\ub099\ud558\uba74 \uc2dc\uc791\ub3fc\uc694 (\uc644\ub8cc\ud558\uba74 \ud3ec\uc778\ud2b8 +' + p + ')', 'sub');
      else if (q.s === QS_ON) line('\uc9c4\ud589 \uc911 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc644\ub8cc\ub97c \ub204\ub974\uba74 \ud655\uc778\ud560 \uc218 \uc788\uc5b4\uc694', 'sub');
      else if (q.s === QS_REP) { line('\uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc644\ub8cc\ud588\uc5b4\uc694 \u00b7 \ud655\uc778\ud574 \uc8fc\uc138\uc694', 'orange', true); k.push({ t: 'row', gap: 8, kids: [btn('\ud655\uc778 (\ud3ec\uc778\ud2b8 +' + p + ')', call('kq.ok', q.id, 'c'), gold), btn('\ub2e4\uc2dc \ud558\uae30', call('kq.redo', q.id, 'c'), { fill: 'card2', tc: 'text', line: 'border' })] }); }
      else if (q.s === QS_DONE) line('\uc644\ub8cc \u00b7 \ud3ec\uc778\ud2b8 +' + p + ' \uc9c0\uae09\ud588\uc5b4\uc694', 'gold');
      else line('\uac00\uc871\uad6c\uc131\uc6d0\uc774 \uac70\uc808\ud588\uc5b4\uc694', 'sub');
    } else {
      if (q.s === QS_WAIT) { line('\uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubcf4\ub0c8\uc5b4\uc694 \u00b7 \uc2b9\ub099\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud3ec\uc778\ud2b8 -' + (q.pt || SEND_COST) + ' \ucc28\uac10\ub3fc\uc694', 'orange', true); k.push({ t: 'row', gap: 8, kids: [btn('\uc2b9\ub099', call('kq.accept', q.id, 'p'), gold), btn('\uac70\uc808', call('kq.reject', q.id, 'p'), { fill: 'card2', tc: 'text', line: 'border' })] }); }
      else if (q.s === QS_ON) { line('\uc2b9\ub099\ud588\uc5b4\uc694 (\ud3ec\uc778\ud2b8 -' + (q.pt || SEND_COST) + ') \u00b7 \ub05d\ub0c8\uc73c\uba74 \uc644\ub8cc\ub97c \ub20c\ub7ec\uc694', 'orange', true); k.push(btn('\uc644\ub8cc', call('kq.fin', q.id, 'p'), gold)); }
      else if (q.s === QS_REP) line('\uc644\ub8cc\ud588\uc5b4\uc694 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ud655\uc778\uc744 \uae30\ub2e4\ub824\uc694', 'sub');
      else if (q.s === QS_DONE) line('\uc644\ub8cc \u00b7 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud588\uc5b4\uc694', 'gold');
      else line('\uac70\uc808\ud588\uc5b4\uc694', 'sub');
    }
    body.push(panel(k, { pad: [12, 8, 12, 0] }));
  }
  if (!list.length) body.push(tx(tab === 'c' ? '\uc544\uc9c1 \ubcf4\ub0b8 \ubbf8\uc158\uc774 \uc5c6\uc5b4\uc694' : '\uac00\uc871\uad6c\uc131\uc6d0\uc774 \ubcf4\ub0b8 \ubbf8\uc158\uc774 \uc544\uc9c1 \uc5c6\uc5b4\uc694', { size: 12.5, color: 'sub', pad: [16, 14, 16, 8] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  const sw = tab === 'c' ? { k: 'c', r: call('kq.tab', cid, 'p') } : { k: 'p', l: call('kq.tab', cid, 'c') };         // \uc88c\uc6b0\ub85c \ubc00\uc5b4 \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158 \u2194 \ubd80\ubaa8\ub2d8 \ubbf8\uc158
  return scr('kidquest', head, body, { dlg: dlg(), sw });
}

async function readDraft(DB, pid) { return DB.prepare('SELECT * FROM drafts WHERE pid=?').bind(pid).first(); }
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uc7a5\uc18c \ub4f1\ub85d(s392): \uc8fc\uc18c(\ub610\ub294 \uc7a5\uc18c \uc774\ub984)\ub97c \uc801\uc5b4 \ucc3e\uc73c\uba74 \uc9c0\ub3c4\uac00 \uadf8\ucabd\uc73c\ub85c \uc62e\uaca8\uac00\uace0, \uc774\ub984\uc744 \uc801\uc5b4 \ub4f1\ub85d\ud558\uba74 \ub3c4\ucc29 \u00b7 \ucd9c\ubc1c\uc744 \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9b0\ub2e4 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const GEO_BASE = 'https://gentle-lab-7e47subway-api.phg0643.workers.dev/kakao-local';
/** \uc8fc\uc18c \u00b7 \uc7a5\uc18c \uc774\ub984 \ucc3e\uae30(\uce74\uce74\uc624 \ub85c\uceec\uc744 \uae38\ub3d9\ubb34 \ud504\ub85d\uc2dc\ub85c) \u2014 \uc8fc\uc18c\ub85c \uba3c\uc800, \uc5c6\uc73c\uba74 \uc7a5\uc18c \uc774\ub984\uc73c\ub85c. \ub3cc\ub824\uc8fc\ub294 \uac12: [{n \uc774\ub984, a \uc8fc\uc18c, la, lo}] \ucd5c\ub300 5\uac1c */
async function geoFind(q, near, env) {
  let err = '';
  const T = () => (AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(4500) } : undefined);
  const fail = (e) => { err = err || (e && e.name === 'TimeoutError' ? '\uc2dc\uac04 \ucd08\uacfc' : '\uc5f0\uacb0 \uc2e4\ud328'); };
  // \uce74\uce74\uc624 \uac80\uc0c9 \u2014 1) \uc11c\ube44\uc2a4 \ubc14\uc778\ub529 GEO(\uc6cc\ucee4\ub07c\ub9ac \uc9c1\uc811 \uc5f0\uacb0, \uac00\uc7a5 \ud655\uc2e4) 2) \uc911\uacc4 \uc6cc\ucee4 \uc8fc\uc18c 3) \ube44\ubc00\ud0a4 KAKAO_REST_KEY \ub85c \uc9c1\uc811
  const get = async (path, qs) => {
    const tries = [];
    const px = GEO_BASE + '?path=' + encodeURIComponent(path) + '&qs=' + encodeURIComponent(qs);
    if (env && env.GEO && typeof env.GEO.fetch === 'function') tries.push(() => env.GEO.fetch(px));
    tries.push(() => fetch(px, T()));
    if (env && env.KAKAO_REST_KEY) tries.push(() => fetch('https://dapi.kakao.com/v2/local/' + path + '?' + qs, Object.assign({ headers: { Authorization: 'KakaoAK ' + env.KAKAO_REST_KEY } }, T())));
    for (const f of tries) {
      try {
        const r = await f();
        if (!r.ok) { err = err || ('\uc751\ub2f5 ' + r.status); continue; }
        const j = await r.json();
        if (j && Array.isArray(j.documents)) { err = ''; return j.documents; }
      } catch (e) { fail(e); }
    }
    return [];
  };
  const ok = (d) => Number.isFinite(+d.x) && Number.isFinite(+d.y) && Math.abs(+d.y) <= 85 && Math.abs(+d.x) <= 180 && (+d.x || +d.y);
  // \uc8fc\uc18c \ucc3e\uae30\uc640 \uc7a5\uc18c \uc774\ub984 \ucc3e\uae30\ub97c \ub3d9\uc2dc\uc5d0 \ubb3b\ub294\ub2e4 \u2014 \uc8fc\uc18c \uacb0\uacfc\ub97c \uba3c\uc800, \uc5c6\uc73c\uba74 \uc7a5\uc18c \uc774\ub984 \uacb0\uacfc
  const [ad, kw] = await Promise.all([
    get('search/address.json', 'query=' + encodeURIComponent(q) + '&size=5'),
    get('search/keyword.json', 'query=' + encodeURIComponent(q) + '&size=5' + (near ? '&x=' + near[1].toFixed(5) + '&y=' + near[0].toFixed(5) : '')),
  ]);
  let out = ad.filter(ok).map((d) => ({ n: (d.road_address && d.road_address.building_name) || d.address_name || q, a: d.address_name || '', la: +d.y, lo: +d.x }));
  if (!out.length) out = kw.filter(ok).map((d) => ({ n: d.place_name || d.address_name || q, a: d.road_address_name || d.address_name || '', la: +d.y, lo: +d.x }));
  // \uce74\uce74\uc624\uac00 \ub9c9\ud614\uac70\ub098 \ubabb \ucc3e\uc73c\uba74 OpenStreetMap(Nominatim) \uc73c\ub85c \ud55c \ubc88 \ub354 \u2014 \uc8fc\uc18c\uc640 \ud559\uad50\u00b7\uac74\ubb3c \uc774\ub984 \ubaa8\ub450 \ubc1b\ub294\ub2e4
  if (!out.length) {
    try {
      const vb = near ? '&viewbox=' + [near[1] - 0.6, near[0] + 0.6, near[1] + 0.6, near[0] - 0.6].map((x) => x.toFixed(4)).join(',') : '';
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=kr&accept-language=ko&q=' + encodeURIComponent(q) + vb,
        Object.assign({ headers: { 'User-Agent': 'gildongmu-kids/1.0 (place search)', Accept: 'application/json' } }, T()));
      if (r.ok) {
        const j = await r.json();
        if (Array.isArray(j)) {
          out = j.filter((d) => ok({ x: d.lon, y: d.lat })).map((d) => {
            const parts = String(d.display_name || '').split(',').map((x) => x.trim()).filter(Boolean);
            return { n: (d.name || parts[0] || q).slice(0, 30), a: parts.slice(d.name ? 1 : 1, 5).reverse().join(' ').slice(0, 60), la: +d.lat, lo: +d.lon };
          });
          if (out.length) err = '';
        }
      } else err = err || ('\uc751\ub2f5 ' + r.status);
    } catch (e) { fail(e); }
  }
  out = out.slice(0, 5);
  if (!out.length && err) out.err = err;                      // \uac80\uc0c9 \uc11c\ubc84 \ubb38\uc81c\uc640 '\uc9c4\uc9dc \uc5c6\uc74c'\uc744 \uad6c\ubd84\ud574 \uc54c\ub9b0\ub2e4
  return out;
}
async function saveDraft(DB, pid, cid, la, lo, name, q, now) {
  await DB.prepare("INSERT INTO drafts(pid,cid,pl,la,lo,name,hh,mm,days,t,q) VALUES(?,?,'',?,?,?,16,0,0,?,?) ON CONFLICT(pid) DO UPDATE SET cid=excluded.cid,pl='',la=excluded.la,lo=excluded.lo,name=excluded.name,hh=16,mm=0,days=0,t=excluded.t,q=excluded.q").bind(pid, cid, la, lo, name, now, q).run();
}
function regSheet(d, results, notice) {
  const body = [tx('\uc7a5\uc18c \ub4f1\ub85d', { size: 15, bold: true, pad: [16, 14, 16, 2] }), tx('\uc8fc\uc18c\ub098 \uc7a5\uc18c \uc774\ub984\uc744 \ucc3e\uc73c\uba74 \uc9c0\ub3c4\uac00 \uadf8\ucabd\uc73c\ub85c \uc62e\uaca8\uac00\uc694. \uc774\ub984\uc744 \uc801\uc5b4 \ub4f1\ub85d\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub3c4\ucc29\ud558\uac70\ub098 \ubc97\uc5b4\ub0a0 \ub54c \uc54c\ub824 \ub4dc\ub824\uc694.', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (notice) body.push(tx(notice, { size: 12, bold: true, color: 'orange', pad: [16, 2, 16, 4] }));
  body.push(panel([{ t: 'field', key: 'kpa', hint: '\uc8fc\uc18c \ub610\ub294 \uac74\ubb3c\u00b7\ud559\uad50\u00b7\ud68c\uc0ac \uc774\ub984 (\uc608: \ub300\ub3d9\ucd08\ub4f1\ud559\uad50 \u00b7 \uac00\uc591\ub85c 12)', value: d.q || '', maxlen: 60, h: 44 },
    { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('\uc8fc\uc18c \ucc3e\uae30', call('kpg.find'), gold)] }], { pad: [12, 6, 12, 0] }));
  if (results && results.length > 1) body.push(panel(results.map((r, i) => ({ t: 'navrow', title: r.n, sub: r.a, act: call('kpg.pick', '', (+r.la).toFixed(6) + '|' + (+r.lo).toFixed(6) + '|' + String(r.n || '').replace(/\|/g, ' ').slice(0, 20)), size: 13, vp: 8 })), { pad: [12, 8, 12, 0], ip: [14, 6, 14, 6] }));
  body.push(tx('\uc6d0\ud558\ub294 \uc704\uce58\uac00 \uc5c6\uc744\uc2dc \uc9c0\ub3c4\ub97c \ud074\ub9ad\ud558\uc5ec \uc704\uce58\ub97c \uc9c0\uc815\ud558\uc138\uc694', { size: 11.5, bold: true, cc: '#1A73E8', color: 'text', pad: [14, 10, 14, 0] }));          // s420: \ud30c\ub780 \ud55c \uc904 \uc548\ub0b4(\uc61b \uc571\uc740 cc \ub97c \ubab0\ub77c \uae30\ubcf8 \uae00\uc0c9)
  body.push({ t: 'tmap', h: 190, r: 14, act: call('kpg.map'), pad: [12, 4, 12, 0], pts: [{ la: d.la, lo: d.lo, k: 's', n: '', l: d.name || '\uc5ec\uae30' }], foc: 0, fz: 17 });          // \uace0\uc815 \uc9c0\ub3c4(live \uc544\ub2d8): \ud31d\uc5c5\uc5d0 MapLibre \ub97c \uc62c\ub9ac\uba74 \uc5f4 \ub54c\ub9c8\ub2e4 \ubc84\ubc85\uc778\ub2e4 \u00b7 \uc704\uce58\ub294 \ucc3e\uae30\ub85c \uc815\ud55c\ub2e4
  body.push(panel([{ t: 'field', key: 'kpn', hint: '\uc7a5\uc18c \uc774\ub984 (\uc608: \uc6b0\ub9ac\uc9d1 \u00b7 00\ud559\uad50)', value: d.name || '', maxlen: 20, h: 44 },
    tx('\uc704\uce58 ' + (+d.la).toFixed(4) + ', ' + (+d.lo).toFixed(4) + ' \u00b7 \uc2dc\uac01 \uc54c\ub9bc\uc740 \ub4f1\ub85d \ub4a4 \uc7a5\uc18c\ub97c \ub20c\ub7ec \uc815\ud560 \uc218 \uc788\uc5b4\uc694', { size: 10.5, color: 'sub', pad: [0, 8, 0, 0] })], { pad: [12, 8, 12, 0] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ucde8\uc18c', call('kpg.cancel'), { fill: 'card2', tc: 'text', line: 'border' }), btn('\ub4f1\ub85d', call('kpg.add'), gold)] });
  return scr('kidreg', [], body, { dlg: dlg() });
}
/** \ub4f1\ub85d\ud55c \uc7a5\uc18c \ubaa9\ub85d \ud31d\uc5c5(s401): \ud55c \uacf3\uc744 \ub204\ub974\uba74 \uadf8 \uc7a5\uc18c\ub97c \uace0\uce58\ub294 \ud31d\uc5c5(kp.<id>)\uc73c\ub85c \ubc14\ub010\ub2e4. */
async function placesSheet(DB, cid) {
  const pls = (await DB.prepare('SELECT id,name,hh,mm,days FROM places WHERE cid=? ORDER BY hh,mm LIMIT ?').bind(cid, MAX_PLACES).all()).results || [];
  const body = [tx('\ub4f1\ub85d\ud55c \uc7a5\uc18c', { size: 15, bold: true, pad: [16, 14, 16, 2] }),
    tx(pls.length ? '\uc7a5\uc18c\ub97c \ub204\ub974\uba74 \uc2dc\uac01 \u00b7 \uc694\uc77c\uc744 \uace0\uce58\uac70\ub098 \uc9c0\uc6b8 \uc218 \uc788\uc5b4\uc694. (' + pls.length + '/' + MAX_PLACES + ')' : '\uc544\uc9c1 \ub4f1\ub85d\ud55c \uc7a5\uc18c\uac00 \uc5c6\uc5b4\uc694. \uc7a5\uc18c\ub97c \ub4f1\ub85d\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub3c4\ucc29\ud558\uac70\ub098 \ubc97\uc5b4\ub0a0 \ub54c \uc54c\ub824 \ub4dc\ub824\uc694.', { size: 12, color: 'sub', pad: [16, 0, 16, 8] })];
  if (pls.length) body.push(panel(pls.map((p, i) => ({ t: 'navrow', title: (i + 1) + '. ' + p.name, sub: p.days ? pad2(p.hh) + ':' + pad2(p.mm) + ' ' + daysTxt(p.days) : '\ucd9c\uc785 \uc54c\ub9bc \u00b7 \uc2dc\uac01 \uc5c6\uc74c', act: call('kp.' + p.id), size: 13, vp: 8 })), { pad: [12, 4, 12, 0], ip: [14, 6, 14, 6] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' }), btn('+ \uc7a5\uc18c \ub4f1\ub85d', call('kpg.open', cid), gold)] });
  return scr('kidpls', [], body, { dlg: dlg() });
}
function placeSheet(d, edit, notice) {
  const body = [tx(edit ? '\uc7a5\uc18c \uace0\uce58\uae30' : '\uc7a5\uc18c \ub4f1\ub85d', { size: 15, bold: true, pad: [16, 14, 16, 2] }), tx('\uc694\uc77c\uc744 \uace0\ub974\uba74 \uadf8 \uc2dc\uac01\uc5d0 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc774 \uc7a5\uc18c\uc5d0 \uc788\uc5b4\uc57c \ud574\uc694(30\ubd84 \uc804\uc5d0 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc54c\ub824\uc694). \uc694\uc77c\uc744 \uc548 \uace0\ub974\uba74 \ub3c4\ucc29 \u00b7 \ucd9c\ubc1c \uc54c\ub9bc\ub9cc \uc640\uc694.', { size: 11, color: 'sub', pad: [16, 0, 16, 6] }),
    ...(notice ? [tx(notice, { size: 12, bold: true, color: 'orange', pad: [16, 4, 16, 2] })] : []),
    panel([{ t: 'field', key: 'kpn', hint: '\uc774\ub984 (\uc608: 00\ud559\uc6d0)', value: d.name || '', maxlen: 20, h: 44 },
      tx('\ub3c4\ucc29\ud574\uc57c \ud558\ub294 \uc2dc\uac01', { size: 11.5, color: 'sub', pad: [0, 10, 0, 2] }), tx(pad2(d.hh) + ':' + pad2(d.mm), { size: 30, bold: true, align: 'center', color: 'text', pad: [0, 2, 0, 8] }),
      { t: 'row', gap: 6, kids: [['\u22121\uc2dc\uac04', -60], ['\u221210\ubd84', -10], ['+10\ubd84', 10], ['+1\uc2dc\uac04', 60]].map((x) => btn(x[0], call('kpl.t', '', String(x[1])), { h: 36, size: 12, fill: 'card2', tc: 'text', line: 'border' })) },
      tx('\uc694\uc77c', { size: 11.5, color: 'sub', pad: [0, 12, 0, 4] }),
      { t: 'row', gap: 4, kids: WD.map((w, i) => btn(w, call('kpl.d', '', String(i)), Object.assign({ h: 38, size: 12 }, (d.days >> i) & 1 ? gold : { fill: 'card2', tc: 'text', line: 'border' }))) },
      tx('\uc704\uce58: \uc9c0\ub3c4\uc5d0\uc11c \uace0\ub978 \uacf3 (' + d.la.toFixed(4) + ', ' + d.lo.toFixed(4) + ')', { size: 10.5, color: 'sub', pad: [0, 10, 0, 0] })], { pad: [12, 6, 12, 0] }),
    { t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: (edit ? [btn('\uc0ad\uc81c', call('kpl.del'), { fill: 'card2', tc: 'orange', line: 'border' })] : []).concat([btn('\ucde8\uc18c', call('kpl.cancel'), { fill: 'card2', tc: 'text', line: 'border' }), btn('\uc800\uc7a5', call('kpl.save'), gold)]) }];
  return scr('kidplace', [], body, { dlg: dlg() });
}

async function cheerSheet(DB, pid, cid, notice) {
  const kids = await childrenOf(DB, pid);
  const cur = kids.find((k) => k.cid === cid) || kids[0];
  if (!cur) return scr('kidcheer', [], [tx('\uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5c6\uc5b4\uc694', { size: 15, bold: true, pad: [16, 20, 16, 12] })], { dlg: dlg() });
  const rows = (await DB.prepare('SELECT id,x FROM cheers WHERE cid=? ORDER BY id LIMIT ?').bind(cur.cid, MAX_CHEER).all()).results || [];
  const body = [tx(nmOf(cur) + ' \uc751\uc6d0\ubb38\uad6c', { size: 15, bold: true, pad: [16, 14, 16, 2] }),
    tx('\ub9cc\ub4e4\uba74 \ud328\ubc00\ub9ac \uc571 \ub9e8 \uc704\uc5d0 \ud750\ub974\ub294 \uae00\uc774 \uc774 \ubb38\uad6c\ub85c \ubc14\ub00c\uc5b4\uc694. \ud558\ub098\ub3c4 \uc5c6\uc73c\uba74 \uae30\ubcf8 \ubb38\uad6c\uac00 \ub098\uc640\uc694. (' + rows.length + '/' + MAX_CHEER + ')', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (kids.length > 1) body.push({ t: 'chips', pad: [12, 4, 12, 0], items: kids.map((k) => ({ label: nmOf(k), on: k.cid === cur.cid, act: call('kh.cheer', k.cid) })) });
  if (notice) body.push(tx(notice, { size: 12, bold: true, color: 'orange', pad: [16, 6, 16, 2] }));
  if (rows.length) body.push(panel(rows.map((r) => ({ t: 'row', gap: 8, pad: [0, 4, 0, 4], kids: [tx(r.x, { size: 13, pad: [0, 8, 0, 0], flex: 1 }), btn('\uc0ad\uc81c', call('kh.cd', cur.cid, String(r.id)), { fill: 'card2', tc: 'orange', line: 'border', h: 32, size: 12 })] })), { pad: [12, 6, 12, 0] }));
  if (rows.length < MAX_CHEER) body.push(panel([{ t: 'field', key: 'kch', hint: '\uc751\uc6d0\ubb38\uad6c (\ucd5c\ub300 ' + CHEER_LEN + '\uc790)', maxlen: CHEER_LEN, h: 44 },
    { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('\ucd94\uac00', call('kh.ca', cur.cid), gold)] }], { pad: [12, 8, 12, 0] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\u2039 \ub4a4\ub85c', call('kn.open'), { fill: 'card2', tc: 'text', line: 'border' }), btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  return scr('kidcheer', [], body, { dlg: dlg() });
}

async function linkSheet(DB, pid, notice) {
  const kids = await childrenOf(DB, pid);
  const body = [tx('\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0', { size: 15, bold: true, pad: [16, 14, 16, 2] }), tx('\uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc758 \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc124\uc815\uc5d0\uc11c QR \uc774\ub098 \uc2dc\ud06c\ub9bf \ud0a4\ub97c \ub9cc\ub4e4\uc5b4 \uc8fc\uc138\uc694(10\ubd84 \ub3d9\uc548 \uc4f8 \uc218 \uc788\uc5b4\uc694).', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (notice) body.push(tx(notice, { size: 12, bold: true, color: 'orange', pad: [16, 2, 16, 4] }));
  for (const k of kids) {
    body.push(panel([tx(nmOf(k) + ' \u00b7 \uc5f0\uacb0\ub428', { size: 13.5, bold: true }), tx('\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + k.stars, { size: 11.5, color: 'sub', pad: [0, 2, 0, 8] }),
      { t: 'field', key: 'kn_' + k.cid.slice(0, 12), hint: '\uac00\uc871\uad6c\uc131\uc6d0 \uc774\ub984 (\uc608: \ubbfc\uc9c0)', value: k.nm || '', maxlen: 8, h: 40 },
      { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('\uc774\ub984 \uc800\uc7a5', call('kl.name', k.cid), gold), btn('\uc5f0\uacb0 \ub04a\uae30', call('kl.unlink', k.cid), { fill: 'card2', tc: 'orange', line: 'border' })] }], { pad: [12, 8, 12, 0] }));
  }
  const pnm = await pnOf(DB, pid);
  body.push(panel([tx('\ub0b4 \uc774\ub984 (\uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \ubcf4\uc5ec\uc694)', { size: 12, bold: true, color: 'sub', pad: [0, 0, 0, 6] }), { t: 'field', key: 'kpn', hint: '\uc608: \uc5c4\ub9c8 \u00b7 \uc544\ube60', value: pnm, maxlen: 8, h: 42 },
    { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('\uc774\ub984 \uc800\uc7a5', call('kl.pname'), gold)] }], { pad: [12, 8, 12, 0] }));
  body.push(panel([tx('\uc0c8 \uac00\uc871\uad6c\uc131\uc6d0 \uc5f0\uacb0', { size: 12, bold: true, color: 'sub', pad: [0, 0, 0, 6] }), { t: 'field', key: 'klc', hint: '\uc2dc\ud06c\ub9bf \ud0a4 \uc785\ub825 (XXXXX-XXXXX)', maxlen: 12, h: 42, watch: true },
    { t: 'field', key: 'kln', hint: '\uac00\uc871\uad6c\uc131\uc6d0 \uc774\ub984 (\uc120\ud0dd)', maxlen: 8, h: 42 },
    { t: 'row', gap: 8, pad: [0, 8, 0, 0], kids: [btn('QR \ucc0d\uae30', call('kl.scan'), { fill: 'card2', tc: 'text', line: 'border' }), btn('\ud0a4\ub85c \uc5f0\uacb0', call('kl.join'), gold)] }], { pad: [12, 8, 12, 0] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  return scr('kidlink', [], body, { dlg: dlg() });
}

/** \uc124\uc815 \ud0ed \ub9e8 \uc704\uc5d0 \ub07c\uc6b8 \ud55c \uc904(\uc5f0\uacb0\ub418\uc5c8\uc744 \ub54c\ub9cc). \uc5f0\uacb0\uc774 \uc5c6\uc73c\uba74 null \u2014 \uae38\ub3d9\ubb34\ub294 \uc544\ubb34\uac83\ub3c4 \ubcf4\uc774\uc9c0 \uc54a\ub294\ub2e4. */
async function settingsRow(DB, pid, kn) {          // \uc124\uc815 \ub9e8 \uc704\uc5d0 \ub07c\uc6b8 \ub178\ub4dc\ub4e4(\uc5f0\uacb0\ub41c \ubd80\ubaa8\uc5d0\uac8c\ub9cc). \uc544\ubb34\ub3c4 \uc5f0\uacb0 \uc548 \ud588\uc73c\uba74 null. kn: \uc0c8 \uc571(\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \ud0ed \ud558\ub098 \u2192 \ud31d\uc5c5\uc5d0\uc11c \uc124\uc815)
  const kids = await childrenOf(DB, pid);
  if (!kids.length) return null;
  const names = kids.map(nmOf).join(', ');
  if (kn) return [
    { t: 'panel', pad: [16, 12, 16, 0], ip: [16, 6, 16, 6], fill: 'card', line: 'border', r: 14, kids: [
      { t: 'navrow', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', sub: '\uc5f0\ub3d9\ub418\uc5c8\uc2b5\ub2c8\ub2e4 \u00b7 ' + names, act: call('kn.open'), size: 14, top: true }] },
  ];
  const kh = (await DB.prepare('SELECT kh FROM devices WHERE id=?').bind(pid).first())?.kh ? true : false;
  const nc = (await DB.prepare('SELECT COUNT(*) n FROM cheers WHERE cid=?').bind(kids[0].cid).first())?.n || 0;
  return [
    { t: 'panel', pad: [16, 12, 16, 0], ip: [16, 6, 16, 6], fill: 'card', line: 'border', r: 14, kids: [
      { t: 'navrow', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', sub: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\uc640 \uc5f0\ub3d9\ub418\uc5c8\uc2b5\ub2c8\ub2e4 \u00b7 ' + names, act: call('kl.open'), size: 14, top: true }] },
    tx('\uac00\uc871 \uad00\ub828 \uc124\uc815', { size: 12, bold: true, color: 'sub', pad: [20, 16, 16, 6] }),
    { t: 'panel', pad: [16, 0, 16, 0], ip: [16, 6, 16, 6], fill: 'card', line: 'border', r: 14, kids: [
      { t: 'toggle', key: 'kidsHome', title: '\uac00\uc871 \ud654\uba74\uc73c\ub85c \uc2dc\uc791', sub: '\ucf1c\uba74 \uc571\uc744 \uc5f4 \ub54c \uac00\uc871 \ud654\uba74\uc774 \uba3c\uc800 \ub098\uc640\uc694. \ub044\uba74 \uae38\ub3d9\ubb34 \ud648\uc73c\ub85c \uc2dc\uc791\ud574\uc694.', on: kh, top: false, vp: 9, size: 14, ssize: 11, onc: 'gold' },
      { t: 'navrow', title: '\uac00\uc871\uad6c\uc131\uc6d0 \uc751\uc6d0\ubb38\uad6c \ub9cc\ub4e4\uae30', sub: kids.length > 1 ? '\uac00\uc871\uad6c\uc131\uc6d0\ub9c8\ub2e4 \ucd5c\ub300 ' + MAX_CHEER + '\uac1c' : nc + '/' + MAX_CHEER + '\uac1c', act: call('kh.cheer'), size: 14, top: true }] },
  ];
}
/** \uac00\uc871\uad6c\uc131\uc6d0 \ub9c8\ucee4 \uc0ac\uc9c4\uc758 \uc5f4\uc1e0 \u2014 \uc9c0\ub3c4 \ud540(g)\uacfc \uc571 \uc800\uc7a5\uc18c\uac00 \uac19\uc740 \uae00\uc744 \uc4f4\ub2e4(\uc571 KidsHub.markerKey \uc640 \uac19\uc740 \uaddc\uce59) */
const markerKey = (cid) => String(cid || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 34);
async function kidMenuSheet(DB, pid) {          // \uc124\uc815 > \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \ud31d\uc5c5: \uc5f0\ub3d9 \u00b7 \uc2dc\uc791 \ud654\uba74 \u00b7 \uc751\uc6d0\ubb38\uad6c \u00b7 \ub9c8\ucee4 \ubcc0\uacbd
  const kids = await childrenOf(DB, pid);
  if (!kids.length) return scr('kidmenu', [], [tx('\uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5c6\uc5b4\uc694', { size: 15, bold: true, pad: [16, 20, 16, 12] })], { dlg: dlg() });
  const kh = (await DB.prepare('SELECT kh FROM devices WHERE id=?').bind(pid).first())?.kh ? true : false;
  const nc = (await DB.prepare('SELECT COUNT(*) n FROM cheers WHERE cid=?').bind(kids[0].cid).first())?.n || 0;
  const body = [tx('\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', { size: 15, bold: true, pad: [16, 14, 16, 2] }),
    tx('\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\uc640 \uc5f0\ub3d9\ub418\uc5c8\uc2b5\ub2c8\ub2e4 \u00b7 ' + kids.map(nmOf).join(', '), { size: 11, color: 'sub', pad: [16, 0, 16, 6] }),
    panel([{ t: 'toggle', key: 'kidsHome', title: '\uac00\uc871 \ud654\uba74\uc73c\ub85c \uc2dc\uc791', sub: '\ucf1c\uba74 \uc571\uc744 \uc5f4 \ub54c \uac00\uc871 \ud654\uba74\uc774 \uba3c\uc800 \ub098\uc640\uc694. \ub044\uba74 \uae38\ub3d9\ubb34 \ud648\uc73c\ub85c \uc2dc\uc791\ud574\uc694.', on: kh, top: false, vp: 9, size: 14, ssize: 11, onc: 'gold' }], { ip: [14, 6, 14, 6] }),
    panel([
      { t: 'navrow', title: '\uac00\uc871\uad6c\uc131\uc6d0 \uc751\uc6d0\ubb38\uad6c \ub9cc\ub4e4\uae30', sub: kids.length > 1 ? '\uac00\uc871\uad6c\uc131\uc6d0\ub9c8\ub2e4 \ucd5c\ub300 ' + MAX_CHEER + '\uac1c' : nc + '/' + MAX_CHEER + '\uac1c', act: call('kh.cheer'), size: 14, top: true },
      { t: 'navrow', title: '\ub9c8\ucee4 \ubcc0\uacbd', sub: '\uc9c0\ub3c4\uc5d0 \ubcf4\uc774\ub294 \uac00\uc871\uad6c\uc131\uc6d0 \ub9c8\ucee4\ub97c \uc0ac\uc9c4\uc73c\ub85c \ubc14\uafd4\uc694', act: call('km.open'), size: 14, top: true },
      { t: 'navrow', title: '\uc5f0\ub3d9 \uad00\ub9ac', sub: '\uac00\uc871\uad6c\uc131\uc6d0 \ucd94\uac00 \u00b7 \uc5f0\uacb0 \ub04a\uae30', act: call('kl.open'), size: 14, top: true }], { ip: [14, 6, 14, 6] }),
    { t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] }];
  return scr('kidmenu', [], body, { dlg: dlg() });
}
async function kidMarkerSheet(DB, pid) {          // \ub9c8\ucee4 \ubcc0\uacbd \ud31d\uc5c5: \uac00\uc871\uad6c\uc131\uc6d0\ub9c8\ub2e4 [\uc0ac\uc9c4 \uace0\ub974\uae30] [\uae30\ubcf8\uc73c\ub85c] \u2014 \uc0ac\uc9c4\uc740 \uc774 \uae30\uae30\uc5d0\ub9cc \uc800\uc7a5\ub3fc\uc694(\uc571\uc774 \ucc98\ub9ac, \uc11c\ubc84\ub294 \ubaa8\ub978\ub2e4)
  const kids = await childrenOf(DB, pid);
  const body = [tx('\ub9c8\ucee4 \ubcc0\uacbd', { size: 15, bold: true, pad: [16, 14, 16, 2] }),
    tx('\uc0ac\uc9c4\uc744 \uace0\ub978 \ub4a4 \ub3d9\uadf8\ub77c\ubbf8 \uc548\uc5d0 \ub4e4\uc5b4\uc624\uac8c \uc62e\uae30\uace0 \ud655\ub300\ud558\uba74, \uc9c0\ub3c4\uc758 \uac00\uc871\uad6c\uc131\uc6d0 \ub9c8\ucee4\uac00 \uadf8 \uc0ac\uc9c4\uc73c\ub85c \ubc14\ub00c\uc5b4\uc694. \uc0ac\uc9c4\uc740 \uc774 \ud3f0\uc5d0\ub9cc \uc800\uc7a5\ub3fc\uc694.', { size: 11, color: 'sub', pad: [16, 0, 16, 6] })];
  if (!kids.length) body.push(tx('\uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5c6\uc5b4\uc694', { size: 13, pad: [16, 8, 16, 8] }));
  else body.push(panel(kids.map((k) => ({ t: 'row', gap: 8, pad: [0, 4, 0, 4], kids: [tx(nmOf(k), { size: 14, bold: true, pad: [0, 10, 0, 0], flex: 1 }),
    btn('\uc0ac\uc9c4 \uace0\ub974\uae30', call('km.pick', k.cid), Object.assign({ h: 34, size: 12 }, gold)), btn('\uae30\ubcf8\uc73c\ub85c', call('km.clr', k.cid), { fill: 'card2', tc: 'text', line: 'border', h: 34, size: 12 })] })), { ip: [14, 8, 14, 8] }));
  body.push({ t: 'row', gap: 8, pad: [12, 12, 12, 14], kids: [btn('\u2039 \ub4a4\ub85c', call('kn.open'), { fill: 'card2', tc: 'text', line: 'border' }), btn('\ub2eb\uae30', call('kl.close'), { fill: 'card2', tc: 'text', line: 'border' })] });
  return scr('kidmk', [], body, { dlg: dlg() });
}
async function startPref(DB, pid) {          // \uc571\uc774 \ucf1c\uc9c8 \ub54c \uba3c\uc800 \ubcfc \ud654\uba74(\uc5f0\uacb0\uc774 \uc788\uace0 \uc124\uc815\uc774 \ucf1c\uc84c\uc744 \ub54c\ub9cc 1)
  const kids = await childrenOf(DB, pid);
  if (!kids.length) return 0;
  return (await DB.prepare('SELECT kh FROM devices WHERE id=?').bind(pid).first())?.kh ? 1 : 0;
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uae38 \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
async function newDraft(DB, pid, cid, la, lo, now) {
  await DB.prepare('INSERT INTO drafts(pid,cid,pl,la,lo,name,hh,mm,days,t) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET cid=excluded.cid,pl=excluded.pl,la=excluded.la,lo=excluded.lo,name=excluded.name,hh=excluded.hh,mm=excluded.mm,days=excluded.days,t=excluded.t')
    .bind(pid, cid, '', la, lo, '', 16, 0, 31, now).run();
}

/** \uae30\uae30 \ud478\uc2dc \ud1a0\ud070\uc744 \uc800\uc7a5\ud55c\ub2e4(\uac19\uc740 \ud1a0\ud070\uc774 \ub2e4\ub978 \uae30\uae30\uc5d0 \ub0a8\uc544 \uc788\uc73c\uba74 \uc9c0\uc6b4\ub2e4 \u2014 \uc571\uc744 \uc9c0\uc6e0\ub2e4 \uae54\uc558\uc744 \ub54c \uc54c\ub9bc\uc774 \uc5c9\ud0a4\uc9c0 \uc54a\uac8c) */
async function saveFt(DB, id, tk, now, en) {
  if (typeof tk !== 'string' || tk.length < 20 || tk.length > 400 || /[^\w:.\-]/.test(tk)) return { ok: false, err: '\ud1a0\ud070 \ubaa8\uc591\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694' };
  await DB.batch([DB.prepare("UPDATE devices SET ft='' WHERE ft=? AND id<>?").bind(tk, id), DB.prepare('UPDATE devices SET ft=?,fa=?,fo=? WHERE id=?').bind(tk, now, en === 0 ? 1 : 0, id)]);          // s589: en 0 = \ud3f0\uc5d0\uc11c \uc54c\ub9bc\uc744 \uaebc \ub450\uc5c8\ub2e4
  return { ok: true };
}
// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 \uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68 \u00b7 \uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00 \uacf5\uac1c \ucabd(s430) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// LEGAL-BEGIN (tools/embed-legal.py \uac00 \ub9cc\ub4e0\ub2e4 \u2014 \uc9c1\uc811 \uace0\uce58\uc9c0 \ub9d0\uace0 docs/legal \uc744 \uace0\uce5c \ub4a4 \ub2e4\uc2dc \uc2e4\ud589)
const LEGAL_DOCS = {"privacy": "# \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68\n\n> \uc2dc\ud589\uc77c: {{LEGAL_DATE}} \u00b7 \ubc84\uc804 1.0\n\n{{OP_NAME}}(\uc774\ud558 \"\uc6b4\uc601\uc790\")\ub294 \u300c\uac1c\uc778\uc815\ubcf4 \ubcf4\ud638\ubc95\u300d \uc81c30\uc870\uc640 \u300c\uc704\uce58\uc815\ubcf4\uc758 \ubcf4\ud638 \ubc0f \uc774\uc6a9 \ub4f1\uc5d0 \uad00\ud55c \ubc95\ub960\u300d(\uc774\ud558 \"\uc704\uce58\uc815\ubcf4\ubc95\")\uc5d0 \ub530\ub77c, \"\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\"(\uac00\uc871\uad6c\uc131\uc6d0\uc6a9 \uc571)\uc640 \"\uae38\ub3d9\ubb34\"(\ubd80\ubaa8\uc6a9 \uc571)\uc758 \uac00\uc871 \uae30\ub2a5(\uc774\ud558 \"\uc11c\ube44\uc2a4\")\uc744 \uc774\uc6a9\ud558\ub294 \ubd84\uc758 \uac1c\uc778\uc815\ubcf4\uc640 \uac1c\uc778\uc704\uce58\uc815\ubcf4\ub97c \uc5b4\ub5bb\uac8c \ucc98\ub9ac\ud558\ub294\uc9c0 \uc54c\ub824 \ub4dc\ub9bd\ub2c8\ub2e4.\n\n## 1. \uc11c\ube44\uc2a4\uac00 \ud558\ub294 \uc77c\n\ubd80\ubaa8(\ubcf4\ud638\uc790)\uac00 \uc5f0\uacb0\ud55c \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ud734\ub300\ud3f0 \uc704\uce58\ub97c \ubd80\ubaa8\uc5d0\uac8c \ubcf4\uc5ec \uc8fc\uace0, \ub3c4\ucc29\u00b7\ucd9c\ubc1c\u00b7\ub0af\uc120 \uacf3\u00b7\ub0a0\uc528\u00b7\ubc30\ud130\ub9ac \uac19\uc740 \uc548\uc804 \uc54c\ub9bc\uacfc \uac00\uc871 \ub300\ud654\u00b7\ubbf8\uc158 \uae30\ub2a5\uc744 \uc81c\uacf5\ud569\ub2c8\ub2e4.\n\n## 2. \ucc98\ub9ac\ud558\ub294 \uac1c\uc778\uc815\ubcf4\uc640 \uac1c\uc778\uc704\uce58\uc815\ubcf4\n\n| \uad6c\ubd84 | \ud56d\ubaa9 | \ucc98\ub9ac \ubaa9\uc801 | \ubcf4\uc720 \uae30\uac04 |\n|---|---|---|---|\n| \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58 | \ud604\uc7ac \uc704\uce58(\uc704\ub3c4\u00b7\uacbd\ub3c4\u00b7\uc815\ud655\ub3c4\u00b7\uc2dc\uac01), \uc774\ub3d9 \ubc29\ud5a5 | \ubd80\ubaa8\uc5d0\uac8c \ud604\uc7ac \uc704\uce58 \ud45c\uc2dc | \uc0c8 \uc704\uce58\ub85c \ubc14\ub014 \ub54c\uae4c\uc9c0(\uc5f0\uacb0\uc744 \ub04a\uc73c\uba74 \uc989\uc2dc \uc0ad\uc81c) |\n| \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58 \uae30\ub85d | \uc9c0\ub09c \uc704\uce58 \uc810 | \uc9c0\ub09c \uae38 \ud45c\uc2dc, \ub0af\uc120 \uacf3 \ud310\ub2e8 | **3\uc77c** |\n| \uc9c0\ub09c \uae38 | \ucd9c\ubc1c~\ub3c4\ucc29 \uacbd\ub85c\uc640 \uc9c0\ub098\uac04 \uc2dc\uac01 | \uc9c0\ub09c \uacbd\ub85c \ubcf4\uae30 | **7\uc77c \u00b7 \ucd5c\ub300 60\uac1c** |\n| \uba38\ubb38 \uacf3 | 30\ubd84 \ub118\uac8c \uba38\ubb38 \uc704\uce58 | \ub0af\uc120 \uacf3 \uc54c\ub9bc \ud310\ub2e8 | **30\uc77c \u00b7 \ucd5c\ub300 200\uac1c** |\n| \uc774\ubca4\ud2b8 | \ub3c4\ucc29\u00b7\ucd9c\ubc1c\u00b7\uc54c\ub9bc \uae30\ub85d | \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9bc \uae30\ub85d \ud45c\uc2dc | **3\uc77c \u00b7 \ucd5c\ub300 150\uac1c** |\n| \ub3d9\ub124 \uc774\ub984 | \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30\uac00 \uc704\uce58\ub85c \uc54c\uc544\ub0b8 \uc2dc\u00b7\ub3d9 \uc774\ub984 | \ubd80\ubaa8 \ud654\uba74\uc5d0 \ub3d9\ub124 \ud45c\uc2dc | \uc704\uce58\uc640 \ud568\uaed8(\uc0c8 \uc704\uce58\ub85c \ubc14\ub014 \ub54c\uae4c\uc9c0) |\n| \uae30\uae30 \uc0c1\ud0dc | \ubc30\ud130\ub9ac \uc794\ub7c9\u00b7\ucda9\uc804 \uc5ec\ubd80 | \ubc30\ud130\ub9ac \ubd80\uc871 \uc54c\ub9bc | \ucd5c\uc2e0 \uac12\ub9cc \ubcf4\uad00 |\n| \uc704\uce58 \uad8c\ud55c \uc0c1\ud0dc | \ud734\ub300\ud3f0\uc758 \uc704\uce58 \uad8c\ud55c\u00b7\uc704\uce58 \uae30\ub2a5\uc774 \ucf1c\uc838 \uc788\ub294\uc9c0(\uaebc\uc9d0 \u00b7 \ub300\ub7b5\uc801\uc778 \uc704\uce58\ub9cc \u00b7 \uc571 \uc0ac\uc6a9 \uc911\uc5d0\ub9cc) | \uc704\uce58\uac00 \uc624\uc9c0 \uc54a\ub294 \uae4c\ub2ed\uc744 \ubcf4\ud638\uc790\uc5d0\uac8c \uc548\ub0b4 | \ucd5c\uc2e0 \uac12\ub9cc \ubcf4\uad00(\uc5f0\uacb0\uc744 \ub04a\uc73c\uba74 \uc989\uc2dc \uc0ad\uc81c) |\n| \ubcf4\ud638\uc790 \ud734\ub300\ud3f0\uc758 \uc54c\ub9bc \uc0c1\ud0dc | \uc54c\ub9bc\uc774 \ucf1c\uc838 \uc788\ub294\uc9c0(\ucf1c\uc9d0 \u00b7 \uaebc\uc9d0) | \uae34\uae09 \ud638\ucd9c \uc54c\ub9bc\uc774 \uac00\uc9c0 \uc54a\ub294 \ub54c\ub97c \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc548\ub0b4 | \ucd5c\uc2e0 \uac12\ub9cc \ubcf4\uad00(\uc5f0\uacb0\ub41c \ub3d9\uc548) |\n| \uc758\uacac | '\uc758\uacac \ubcf4\ub0b4\uae30'\uc5d0 \uc801\uc740 \uae00, \uc571 \ubc84\uc804, \ubcf4\ub0b8 \uc2dc\uac01(\uae30\uae30 \ubc88\ud638\ub294 \uc800\uc7a5\ud558\uc9c0 \uc54a\uc74c. \ud558\ub8e8\uc5d0 \ubcf4\ub0b8 \uc218\ub97c \uc138\ub824\uace0 \ub0a0\ub9c8\ub2e4 \ubc14\ub00c\ub294 \ub418\ub3cc\ub9b4 \uc218 \uc5c6\ub294 \ud45c\uc2dc\ub9cc \ub460) | \ubb38\uc758 \ud655\uc778, \uc11c\ube44\uc2a4 \uac1c\uc120 | **1\ub144** |\n| \uae34\uae09 \ud638\ucd9c\u00b7\ub370\ub9ac\ub7ec \uc640\uc918 | \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub204\ub978 \uc885\ub958, \ub204\ub978 \uc2dc\uac01, \uadf8\ub54c\uc758 \uc704\uce58\uc640 \uac00\uae4c\uc6b4 \uc7a5\uc18c \uc774\ub984 | \ubcf4\ud638\uc790\uc5d0\uac8c \uc54c\ub9bc | **7\uc77c** |\n| \uc7a5\uc18c \ub4f1\ub85d | \ubd80\ubaa8\uac00 \ub4f1\ub85d\ud55c \uc7a5\uc18c \uc774\ub984\u00b7\uc704\uce58\u00b7\uc2dc\uac01 | \ub3c4\ucc29\u00b7\ucd9c\ubc1c \uc54c\ub9bc | \ubd80\ubaa8\uac00 \uc0ad\uc81c\ud558\uac70\ub098 \uc5f0\uacb0\uc744 \ub04a\uc744 \ub54c\uae4c\uc9c0 |\n| \ub300\ud654 | \uac00\uc871 \ub300\ud654 \uae00 | \uac00\uc871 \uc18c\ud1b5 | **7\uc77c \u00b7 \ucd5c\ub300 300\uac1c** |\n| \ubbf8\uc158\u00b7\uc751\uc6d0\ubb38\uad6c | \ubbf8\uc158, \uc751\uc6d0\ubb38\uad6c | \uac00\uc871 \uc18c\ud1b5 | \ucd5c\ub300 100\uac1c(\ubbf8\uc158) \u00b7 \uc5f0\uacb0\uc744 \ub04a\uc744 \ub54c\uae4c\uc9c0 |\n| \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 | \ubcf4\ud638\uc790 \uae30\uae30 \ubc88\ud638, \ud655\uc778\ud55c \uc2dc\uac01\u00b7\ubc84\uc804(\"\ub9cc 14\uc138 \ubbf8\ub9cc\uc774\uba74 \ubc95\uc815\ub300\ub9ac\uc778\uc774\uba70, \uac00\uc871\uad6c\uc131\uc6d0\uc740 \ub9cc 13\uc138 \uc774\uc0c1\" \uc120\uc5b8) | \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubcf4\uae30 \uc804 \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 | \ubcf4\ud638\uc790 \uae30\uae30\uac00 \uc0ad\uc81c\ub420 \ub54c\uae4c\uc9c0 |\n| \ub3d9\uc758 \uae30\ub85d | \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30 \ubc88\ud638, \ub3d9\uc758 \ubc84\uc804\u00b7\uc2dc\uac01 | \ubcf4\ud638\uc790\u00b7\uac00\uc871\uad6c\uc131\uc6d0 \ub3d9\uc758 \uc99d\ube59 | \uc57d 400\uc77c |\n| \uc704\uce58 \uc774\uc6a9\u00b7\uc81c\uacf5 \uc0ac\uc2e4 | \uc2dc\uac01, \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30 \ubc88\ud638, \ubcf4\ud638\uc790 \uae30\uae30 \ubc88\ud638, \uc885\ub958(\ud654\uba74 \ubcf4\uae30 \u00b7 \uc54c\ub9bc). **\uc88c\ud45c\ub294 \ud3ec\ud568\ud558\uc9c0 \uc54a\uc74c** | \uc704\uce58\uc815\ubcf4\ubc95 \uc81c16\uc870 \uc758\ubb34 \uc774\ud589 | **\uc57d 200\uc77c(6\uac1c\uc6d4 \uc774\uc0c1)** \u2014 \uc5f0\uacb0\uc744 \ub04a\uc5b4\ub3c4 \uc774 \uae30\uac04\uc740 \ubcf4\uad00 |\n| \uad6c\ub3c5 \uc815\ubcf4 | \uad6c\uae00 Play \uad6c\ub9e4 \ud1a0\ud070, \uad6c\ub3c5 \uc0c1\ud0dc, \uc774\uc6a9 \uae30\uac04\uc774 \ub05d\ub098\ub294 \uc2dc\uac01, \ubcf4\ud638\uc790 \uae30\uae30 \ubc88\ud638 | \uc720\ub8cc \uae30\ub2a5(\uac00\uc871\uad6c\uc131\uc6d0 \uc2e4\uc2dc\uac04 \uc704\uce58 \ubcf4\uae30) \uc774\uc6a9 \uc790\uaca9 \ud655\uc778 | \uad6c\ub3c5\uc774 \ub05d\ub09c \ub4a4 \uc57d 13\uac1c\uc6d4(\ubd84\uc7c1\u00b7\ubb38\uc758 \ub300\uc751) \ud6c4 \uc0ad\uc81c |\n| \uc774\uc6a9 \ud1b5\uacc4 | \ub0a0\uc9dc\ubcc4 \uac00\uc785\u00b7\uc5f0\uacb0\u00b7\ud655\uc778\u00b7\ud638\ucd9c\u00b7\uad6c\ub3c5 **\ud69f\uc218**(\ub204\uac00 \ud588\ub294\uc9c0\ub294 \ub0a8\uae30\uc9c0 \uc54a\uc74c) | \uc11c\ube44\uc2a4 \uac1c\uc120\uacfc \uc6b4\uc601 | \uac1c\uc778\uc744 \uc2dd\ubcc4\ud560 \uc218 \uc5c6\ub294 \ud1b5\uacc4\ub85c \ubcf4\uad00 |\n| \uae30\uae30 \uc2dd\ubcc4 | \uc11c\ube44\uc2a4\uac00 \ub9cc\ub4e0 \uc784\uc758\uc758 \uae30\uae30 \ubc88\ud638\u00b7\ube44\ubc00\ud0a4, \ud478\uc2dc \uc54c\ub9bc \ud1a0\ud070 | \uae30\uae30 \uc5f0\uacb0\u00b7\uc54c\ub9bc \uc804\uc1a1 | \uc5f0\uacb0\uc744 \ub04a\uc744 \ub54c\uae4c\uc9c0 |\n| \ubd80\ubaa8\uac00 \uc785\ub825\ud55c \uc8fc\uc18c | \uc7a5\uc18c \ub4f1\ub85d \ub54c \uac80\uc0c9\ud55c \uc8fc\uc18c\u00b7\uc7a5\uc18c \uc774\ub984 | \uc9c0\ub3c4 \uc704\uce58 \ucc3e\uae30 | \ub4f1\ub85d \uc791\uc5c5 \uc911\uc5d0\ub9cc \uc784\uc2dc \ubcf4\uad00(\ub4f1\ub85d\u00b7\ucde8\uc18c \uc2dc \uc0ad\uc81c, \uc4f0\ub2e4 \ub9cc \uac83\uc740 1\uc77c \ub4a4 \uc0ad\uc81c) |\n\n- \uc774\ub984, \uc804\ud654\ubc88\ud638, \uc774\uba54\uc77c, \uc0ac\uc9c4 \uac19\uc740 \uc9c1\uc811 \uc2dd\ubcc4\uc815\ubcf4\ub294 **\uc218\uc9d1\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4**. (\ubcc4\uba85\uc740 \ubcf4\ud638\uc790\uac00 \uc815\ud558\ub294 \uc774\ub984\uc785\ub2c8\ub2e4.)\n- \uad11\uace0 \uc2dd\ubcc4\uc790\ub294 \uc0ac\uc6a9\ud558\uc9c0 \uc54a\uc73c\uba70, \uad11\uace0\u00b7\ubd84\uc11d SDK\ub97c \ub123\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n\n- **\ub9cc 13\uc138 \uc774\uc0c1**\ub9cc \uc774\uc6a9\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4. \ub9cc 14\uc138 \ubbf8\ub9cc \uac00\uc871\uad6c\uc131\uc6d0\uc740 \ubc95\uc815\ub300\ub9ac\uc778(\ubcf4\ud638\uc790)\uc758 \ub3d9\uc758\uac00 \ud544\uc694\ud558\uba70, \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubcf4\uae30 \uc804\uc5d0 \uc571\uc5d0\uc11c \uc774\ub97c \ud655\uc778\ud569\ub2c8\ub2e4. \ud655\uc778 \uc804\uc5d0\ub294 \uc704\uce58\u00b7\uc54c\ub9bc\uc774 \ubcf4\ud638\uc790\uc5d0\uac8c \uc81c\uacf5\ub418\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n\n## 3. \uc704\uce58\ub97c \ubcf4\ub0b4\ub294 \uc8fc\uae30\n- \ud3c9\uc18c: \uba48\ucdb0 \uc788\uc73c\uba74 \uc57d 5\ubd84\ub9c8\ub2e4 \ubcf4\ub0c5\ub2c8\ub2e4. \uc6c0\uc9c1\uc774\ub294 \ub3d9\uc548\uc5d0\ub294 \uc2e4\uc81c\ub85c \uc9c0\ub098\uac04 \uae38\uc744 \ubcf4\uc5ec \uc8fc\uae30 \uc704\ud574 \uc57d 5\ucd08\ub9c8\ub2e4 \uc704\uce58\ub97c \uae30\ub85d\ud574 \uc57d 1\ubd84\ub9c8\ub2e4 \ubaa8\uc544 \ubcf4\ub0b4\uba70, \ud1b5\uc2e0\uc774 \uc548 \ub418\uba74 \ud734\ub300\ud3f0\uc5d0 \ucd5c\ub300 24\uc2dc\uac04 \ub450\uc5c8\ub2e4\uac00 \ub2e4\uc2dc \uc5f0\uacb0\ub420 \ub54c \ubcf4\ub0c5\ub2c8\ub2e4(\uc704\uce58 \uacf5\uc720\ub97c \ub044\uac70\ub098 \uc5f0\uacb0\uc744 \ub04a\uc73c\uba74 \ud734\ub300\ud3f0\uc5d0 \ub0a8\uc740 \uae30\ub85d\ub3c4 \uc9c0\uc6c1\ub2c8\ub2e4). \uc624\ub798 \uac00\ub9cc\ud788 \uc788\uace0 \ub4f1\ub85d\ud55c \uc7a5\uc18c\u00b7\uc57d\uc18d\uacfc \uba40\ub9ac \ub5a8\uc5b4\uc838 \uc788\uc73c\uba74 \ubc30\ud130\ub9ac\ub97c \uc544\ub07c\uae30 \uc704\ud574 \uc57d 8\ubd84\ub9c8\ub2e4 \ubcf4\ub0bc \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n- **\uae34\uae09 \ud638\ucd9c\u00b7\ub370\ub9ac\ub7ec \uc640\uc918**\ub97c \ub204\ub978 \ub4a4 30\ubd84 \ub3d9\uc548\uc740 \ubcf4\ud638\uc790\uac00 \uc9c0\ub3c4\ub97c \ubcf4\uc9c0 \uc54a\uc544\ub3c4 \ube60\ub978 \uc8fc\uae30(2.5~15\ucd08)\ub85c \ubcf4\ub0c5\ub2c8\ub2e4.\n- **\ubcf4\ud638\uc790\uac00 \uc9c0\ub3c4\ub97c \ubcf4\uace0 \uc788\ub294 \ub3d9\uc548**: 2.5~15\ucd08\ub9c8\ub2e4 \ubcf4\ub0b4 \uc2e4\uc2dc\uac04\ucc98\ub7fc \ubcf4\uc5ec \uc90d\ub2c8\ub2e4(\ubcf4\ud638\uc790\uac00 \ud654\uba74\uc744 \ub2eb\uc73c\uba74 \uace7 \ud3c9\uc18c\ub85c \ub3cc\uc544\uac11\ub2c8\ub2e4). \uc774\ub54c \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc758 \ub9e8 \uc704 \uc904\uacfc \uc54c\ub9bc\uc5d0 \"\ubd80\ubaa8\ub2d8\uc774 \uc9c0\uae08 \ub0b4 \uc704\uce58\ub97c \ubcf4\uace0 \uc788\uc5b4\uc694\"\uac00 \ud45c\uc2dc\ub429\ub2c8\ub2e4.\n\n## 4. \uac1c\uc778\uc815\ubcf4\ub97c \uc81c3\uc790\uc5d0\uac8c \uc81c\uacf5\ud558\ub294 \uacbd\uc6b0\n- \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc704\uce58\ub294 **\uc5f0\uacb0\ub41c \ubcf4\ud638\uc790\uc5d0\uac8c\ub9cc** \uc81c\uacf5\ub429\ub2c8\ub2e4. \uadf8 \ubc16\uc758 \uc81c3\uc790\uc5d0\uac8c \uc81c\uacf5\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. (\ubc95\ub839\uc5d0 \ub530\ub978 \uc694\uccad\uc774 \uc788\ub294 \uacbd\uc6b0\ub294 \uc81c\uc678)\n\n## 5. \ucc98\ub9ac \uc704\ud0c1 \ubc0f \uad6d\uc678 \uc774\uc804\n\uc11c\ube44\uc2a4 \uc6b4\uc601\uc744 \uc704\ud574 \uc544\ub798 \uc0ac\uc5c5\uc790\uc758 \uc11c\ube44\uc2a4\ub97c \uc0ac\uc6a9\ud569\ub2c8\ub2e4. \uc544\ub798 \uc0ac\uc5c5\uc790\uc758 \uc11c\ubc84\ub294 \uad6d\uc678\uc5d0 \uc788\uc744 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n\n| \uc218\ud0c1\uc790 | \uc704\ud0c1 \uc5c5\ubb34 | \uc774\uc804\ub418\ub294 \ud56d\ubaa9 | \ube44\uace0 |\n|---|---|---|---|\n| Cloudflare, Inc. | \uc11c\ubc84 \uc6b4\uc601, \ub370\uc774\ud130\ubca0\uc774\uc2a4 \ubcf4\uad00 | 2\ud56d\uc758 \uc11c\ubc84 \ubcf4\uad00 \ud56d\ubaa9 \uc804\uccb4 | \uad6d\uc678 \ucc98\ub9ac \uac00\ub2a5 |\n| Google LLC (Firebase Cloud Messaging) | \ud478\uc2dc \uc54c\ub9bc \uc804\uc1a1 | \ud478\uc2dc \ud1a0\ud070, \uc54c\ub9bc \ubb38\uad6c | \uad6d\uc678 \ucc98\ub9ac \uac00\ub2a5 |\n| Google LLC (Google Play \uacb0\uc81c \u00b7 Play Developer API) | \uc720\ub8cc \uad6c\ub3c5 \uacb0\uc81c \ucc98\ub9ac, \uad6c\ub3c5 \ud655\uc778 | \uad6c\ub9e4 \ud1a0\ud070(\uc6b4\uc601\uc790 \uc11c\ubc84\uac00 \uad6c\uae00\uc5d0 \ud655\uc778) | \uce74\ub4dc \ub4f1 \uacb0\uc81c \uc815\ubcf4\ub294 \uad6c\uae00\uc774 \ucc98\ub9ac\ud558\uba70 \uc6b4\uc601\uc790\ub294 \ubc1b\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. \uad6d\uc678 \ucc98\ub9ac \uac00\ub2a5 |\n| Open-Meteo | \ub0a0\uc528\u00b7\ub300\uae30\uc9c8 \uc870\ud68c | \ub300\ub7b5\uc758 \uc704\uce58(\uc88c\ud45c, \uc18c\uc218 2\uc790\ub9ac \u00b7 \uc57d 1km \ub2e8\uc704) | \uac1c\uc778 \uc2dd\ubcc4 \uc815\ubcf4 \uc5c6\uc74c |\n| OpenFreeMap / OpenStreetMap | \uc9c0\ub3c4 \uc774\ubbf8\uc9c0 | \ubcf4\uace0 \uc788\ub294 \uc9c0\ub3c4 \ubc94\uc704 | \uac1c\uc778 \uc2dd\ubcc4 \uc815\ubcf4 \uc5c6\uc74c |\n| Kakao (\ub85c\uceec API, \uc6b4\uc601\uc790 \uc11c\ubc84 \uacbd\uc720) | \uc8fc\uc18c\u00b7\uc7a5\uc18c \uac80\uc0c9 | \uac80\uc0c9\uc5b4 | \ubcf4\ud638\uc790\uac00 \uc7a5\uc18c \ub4f1\ub85d \ub54c \uac80\uc0c9\ud55c \ub54c\ub9cc. \uac19\uc740 \uac80\uc0c9\uc744 \ube60\ub974\uac8c \ud558\ub824\uace0 \uc6b4\uc601\uc790 \uc11c\ubc84\uac00 \uac80\uc0c9\uc5b4\uc640 \uacb0\uacfc\ub97c \ucd5c\ub300 90\uc77c \uc784\uc2dc \uc800\uc7a5\ud560 \uc218 \uc788\uc73c\uba70, \uc774\uc6a9\uc790 \uc2dd\ubcc4 \uc815\ubcf4\ub294 \ud568\uaed8 \uc800\uc7a5\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4 |\n| \uae30\uae30 \uc6b4\uc601\uccb4\uc81c(\uc548\ub4dc\ub85c\uc774\ub4dc \uc704\uce58 \ubcc0\ud658 \uae30\ub2a5) | \uac00\uc871\uad6c\uc131\uc6d0 \uae30\uae30\uac00 \uc704\uce58\ub85c \ub3d9\ub124 \uc774\ub984\uc744 \uc54c\uc544\ub0b4\ub294 \uae30\ub2a5 | \uae30\uae30 \uc548\uc5d0\uc11c \ucc98\ub9ac\ub418\uba70, \uae30\uae30 \uc81c\uc870\uc0ac\u00b7\uad6c\uae00 \uc11c\ube44\uc2a4\ub85c \uc704\uce58\uac00 \uc804\ub2ec\ub420 \uc218 \uc788\uc2b5\ub2c8\ub2e4 | \uc6b4\uc601\uc790 \uc11c\ubc84\ub97c \uac70\uce58\uc9c0 \uc54a\uc74c |\n\n## 6. \ubcf4\ud638\uc790\uc640 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uad8c\ub9ac\n- \ubcf4\ud638\uc790\uc640 \uac00\uc871\uad6c\uc131\uc6d0\uc740 \uc5b8\uc81c\ub4e0 \uc5f0\uacb0\uc744 \ub04a\uc744 \uc218 \uc788\uace0, \ub04a\uc73c\uba74 \ud574\ub2f9 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc704\uce58\u00b7\uacbd\ub85c\u00b7\uba38\ubb38 \uacf3\u00b7\uc7a5\uc18c\u00b7\ub300\ud654\u00b7\ubbf8\uc158\u00b7\uc54c\ub9bc \uae30\ub85d\uc774 **\uc989\uc2dc \uc0ad\uc81c**\ub429\ub2c8\ub2e4(\ubc95\uc815 \ubcf4\uad00 \ub300\uc0c1\uc778 6\ud56d\uc758 \uc774\uc6a9\u00b7\uc81c\uacf5 \uc0ac\uc2e4 \uc790\ub8cc\ub294 \uc81c\uc678).\n- \uac00\uc871\uad6c\uc131\uc6d0\uc740 \uac00\uc871\uad6c\uc131\uc6d0 \uc571 \uc124\uc815\uc5d0\uc11c \uc704\uce58 \uacf5\uc720\ub97c \ub044\uac70\ub098 \ub3d9\uc758\ub97c \ucca0\ud68c\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n- \ub9cc 14\uc138 \ubbf8\ub9cc \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uac1c\uc778\uc815\ubcf4\ub294 \ubc95\uc815\ub300\ub9ac\uc778(\ubcf4\ud638\uc790)\uc758 \ub3d9\uc758\ub97c \ubc1b\uc544 \ucc98\ub9ac\ud558\uba70, \uc11c\ube44\uc2a4\ub294 \uac00\uc871\uad6c\uc131\uc6d0 \ubcf8\uc778\uc758 \ub3d9\uc758\ub3c4 \ud568\uaed8 \ubc1b\uc2b5\ub2c8\ub2e4.\n- \uc5f4\ub78c\u00b7\uc815\uc815\u00b7\uc0ad\uc81c\u00b7\ucc98\ub9ac\uc815\uc9c0 \uc694\uccad\uc740 \uc544\ub798 \uc5f0\ub77d\ucc98\ub85c \ud558\uc2e4 \uc218 \uc788\uc2b5\ub2c8\ub2e4. 10\uc77c \uc548\uc5d0 \ub2f5\ubcc0\ub4dc\ub9bd\ub2c8\ub2e4.\n- \uac1c\uc778\uc704\uce58\uc815\ubcf4\uc758 \uc774\uc6a9\u00b7\uc81c\uacf5 \uc0ac\uc2e4 \ud655\uc778 \uc790\ub8cc(\uc2dc\uac01\u00b7\uac00\uc871\uad6c\uc131\uc6d0\u00b7\ubcf4\ud638\uc790\u00b7\uc885\ub958, \uc88c\ud45c \uc5c6\uc74c)\ub294 \uc704\uce58\uc815\ubcf4\ubc95 \uc81c16\uc870\uc5d0 \ub530\ub77c \uc57d 200\uc77c \ubcf4\uad00\ud569\ub2c8\ub2e4. \uc5f0\uacb0\uc744 \ub04a\uac70\ub098 \uc0ad\uc81c\ub97c \uc694\uccad\ud558\uc154\ub3c4 \uc774 \uc790\ub8cc\ub294 \ubc95\uc815 \uae30\uac04 \ub3d9\uc548 \ub0a8\uc2b5\ub2c8\ub2e4.\n\n## 7. \ud30c\uae30\n\ubcf4\uc720 \uae30\uac04\uc774 \uc9c0\ub098\uac70\ub098 \ubaa9\uc801\uc744 \uc774\ub8ec \uac1c\uc778\uc815\ubcf4\ub294 \uc9c0\uccb4 \uc5c6\uc774 \uc0ad\uc81c\ud569\ub2c8\ub2e4. \uc11c\ubc84\ub294 10\ubd84\ub9c8\ub2e4 \uae30\uac04\uc774 \uc9c0\ub09c \uae30\ub85d\uc744 \uc9c0\uc6c1\ub2c8\ub2e4. \uc0ad\uc81c\ub41c \uc815\ubcf4\ub294 \ubcf5\uad6c\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n\n## 8. \uc548\uc804\uc131 \ud655\ubcf4 \uc870\uce58\n- \uae30\uae30\uc640 \uc11c\ubc84 \uc0ac\uc774\uc758 \ud1b5\uc2e0\uc740 \uc554\ud638\ud654(HTTPS)\ud569\ub2c8\ub2e4.\n- \uae30\uae30\ubcc4 \ube44\ubc00\ud0a4\ub85c \uc694\uccad\uc744 \ud655\uc778\ud558\uace0, \uc5f0\uacb0\ub41c \ubcf4\ud638\uc790\ub9cc \ud574\ub2f9 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc815\ubcf4\ub97c \ubcfc \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n- \uae30\ub85d\uc740 \uc704 \uae30\uac04\uc774 \uc9c0\ub098\uba74 \uc790\ub3d9\uc73c\ub85c \uc9c0\uc6c1\ub2c8\ub2e4.\n\n## 9. \uac1c\uc778\uc815\ubcf4 \ubcf4\ud638\ucc45\uc784\uc790 \ubc0f \ubb38\uc758\n- \ucc45\uc784\uc790: {{OP_MGR}}\n- \uc5f0\ub77d\ucc98: {{OP_CONTACT}}\n- \uce68\ud574 \uc2e0\uace0\u00b7\uc0c1\ub2f4: \uac1c\uc778\uc815\ubcf4\uce68\ud574\uc2e0\uace0\uc13c\ud130 (privacy.kisa.or.kr, 118), \uac1c\uc778\uc815\ubcf4\ubd84\uc7c1\uc870\uc815\uc704\uc6d0\ud68c (kopico.go.kr, 1833-6972)\n\n## 10. \ubcc0\uacbd\n\uc774 \ubc29\uce68\uc774 \ubc14\ub00c\uba74 \uc2dc\ud589 7\uc77c \uc804\uc5d0 \uc571\uacfc {{LEGAL_URL}}\uc5d0 \uc54c\ub9bd\ub2c8\ub2e4. \uc218\uc9d1 \ud56d\ubaa9\uc774\ub098 \uc704\uce58 \ubcf4\uace0 \ubc29\uc2dd\uc774 \ub2ec\ub77c\uc9c0\ub294 \uc911\uc694\ud55c \ubcc0\uacbd\uc740 \ubcf4\ud638\uc790\uc640 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ub3d9\uc758\ub97c \ub2e4\uc2dc \ubc1b\uc2b5\ub2c8\ub2e4.\n", "terms": "# \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00\n\n> \uc2dc\ud589\uc77c: {{LEGAL_DATE}} \u00b7 \ubc84\uc804 1.0\n\n## \uc81c1\uc870 (\ubaa9\uc801)\n\uc774 \uc57d\uad00\uc740 {{OP_NAME}}\uac00 \uc81c\uacf5\ud558\ub294 \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc11c\ube44\uc2a4(\uc774\ud558 \"\uc11c\ube44\uc2a4\")\uc758 \uc774\uc6a9\uacfc \uad00\ub828\ud574 \uc6b4\uc601\uc790\uc640 \uc774\uc6a9\uc790(\ubcf4\ud638\uc790\u00b7\uac00\uc871\uad6c\uc131\uc6d0)\uc758 \uad8c\ub9ac\uc640 \uc758\ubb34\ub97c \uc815\ud569\ub2c8\ub2e4.\n\n## \uc81c2\uc870 (\uc6a9\uc5b4)\n1. \"\ubcf4\ud638\uc790\": \uac00\uc871\uad6c\uc131\uc6d0\uc744 \ubcf4\ud638\ud560 \ubc95\uc801 \uad8c\ud55c\uc774 \uc788\ub294 \uc0ac\ub78c\uc73c\ub85c, \uac00\uc871\uad6c\uc131\uc6d0 \ud734\ub300\ud3f0\uacfc \uc5f0\uacb0\ud55c \uc0ac\ub78c.\n2. \"\uac00\uc871\uad6c\uc131\uc6d0\": \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc571\uc744 \uc4f0\uba70 \uc704\uce58\ub97c \uc54c\ub9ac\ub294 \uc0ac\ub78c.\n3. \"\uac1c\uc778\uc704\uce58\uc815\ubcf4\": \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc704\uce58(\uc704\ub3c4\u00b7\uacbd\ub3c4\u00b7\uc2dc\uac01)\uc5d0 \uad00\ud55c \uc815\ubcf4.\n4. \"\uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4\": \uac1c\uc778\uc704\uce58\uc815\ubcf4\ub97c \uc774\uc6a9\ud574 \uc81c\uacf5\ud558\ub294 \uc774 \uc11c\ube44\uc2a4\uc758 \uae30\ub2a5 \uc77c\uccb4.\n\n## \uc81c3\uc870 (\uc11c\ube44\uc2a4 \ub0b4\uc6a9)\n1. \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ud604\uc7ac \uc704\uce58\uc640 \uc9c0\ub09c \uae38 \ubcf4\uae30\n2. \uc7a5\uc18c \ub4f1\ub85d\uacfc \ub3c4\ucc29\u00b7\ucd9c\ubc1c\u00b7\ub0af\uc120 \uacf3\u00b7\ub0a0\uc528\u00b7\ubc30\ud130\ub9ac \uc54c\ub9bc, \uae34\uae09 \ud638\ucd9c\u00b7\ub370\ub9ac\ub7ec \uc640\uc918\n3. \uac00\uc871 \ub300\ud654, \ubbf8\uc158, \uc751\uc6d0\ubb38\uad6c\n\n## \uc81c3\uc870\uc7582 (\uc720\ub8cc \uad6c\ub3c5)\n1. \uac00\uc871\uad6c\uc131\uc6d0 \uc571, \uae34\uae09 \ud638\ucd9c\u00b7\ub370\ub9ac\ub7ec \uc640\uc918 \uc54c\ub9bc\uc740 \uad6c\ub3c5\uacfc \uad00\uacc4\uc5c6\uc774 \ubb34\ub8cc\uc785\ub2c8\ub2e4. \ubcf4\ud638\uc790 \uc571\uc5d0\uc11c \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc2e4\uc2dc\uac04 \uc704\uce58\ub97c \ubcf4\ub294 \uae30\ub2a5\uc740 \uc720\ub8cc \uad6c\ub3c5\uc774 \ud544\uc694\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4. \uc720\ub8cc\ub85c \ubc14\ub00c\ub294 \uc2dc\uc810\uc740 \uc571\uacfc \uc774 \uc57d\uad00\uc73c\ub85c \ubbf8\ub9ac \uc54c\ub9bd\ub2c8\ub2e4.\n2. \uc694\uae08\uc740 \uc6d4 2,900\uc6d0(\ubd80\uac00\uac00\uce58\uc138 \ud3ec\ud568)\uc774\uba70, \ud55c \ub2ec \ub2e8\uc704\ub85c \uacb0\uc81c\ub418\ub294 \uc815\uae30\uacb0\uc81c\uc785\ub2c8\ub2e4(\uc5f0 \ub2e8\uc704 \uc694\uae08\uc81c\ub294 \uc5c6\uc2b5\ub2c8\ub2e4). \ucc98\uc74c \uad6c\ub3c5\ud558\uba74 14\uc77c \ubb34\ub8cc \uccb4\ud5d8\uc774 \uc8fc\uc5b4\uc9c8 \uc218 \uc788\uc73c\uba70, **\uccb4\ud5d8 \uae30\uac04\uc774 \ub05d\ub098\uae30 \uc804\uc5d0 \ud574\uc9c0\ud558\uc9c0 \uc54a\uc73c\uba74 \uc6d4 2,900\uc6d0\uc774 \uc790\ub3d9\uc73c\ub85c \uacb0\uc81c\ub418\uace0 \uc774\ud6c4 \ub9e4\ub2ec \uac31\uc2e0\ub429\ub2c8\ub2e4.**\n3. \uacb0\uc81c\u00b7\ud574\uc9c0\u00b7\ud658\ubd88\uc740 \uad6c\uae00 Play \uc758 \uc815\uae30\uacb0\uc81c \uc815\ucc45\uacfc \uad6c\uae00 Play \uc124\uc815 > \uc815\uae30\uacb0\uc81c\uc5d0\uc11c \ucc98\ub9ac\ud569\ub2c8\ub2e4. \ud574\uc9c0\ud574\ub3c4 \uc774\ubbf8 \uacb0\uc81c\ud55c \uc774\uc6a9 \uae30\uac04\uc774 \ub05d\ub0a0 \ub54c\uae4c\uc9c0\ub294 \uacc4\uc18d \uc4f8 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n4. \uc6b4\uc601\uc790\ub294 \uad6c\ub3c5 \ud655\uc778\uc744 \uc704\ud574 \uad6c\uae00\uc5d0\uc11c \ubc1b\uc740 \uad6c\ub9e4 \ud1a0\ud070\uacfc \uc774\uc6a9 \uae30\uac04\ub9cc \ubcf4\uad00\ud558\uba70 \uce74\ub4dc \ub4f1 \uacb0\uc81c \uc815\ubcf4\ub294 \ubc1b\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4. \uac19\uc740 \uad6c\uae00 \uacc4\uc815\uc73c\ub85c \ub2e4\ub978 \uae30\uae30\uc5d0\uc11c '\uad6c\ub9e4 \ubcf5\uc6d0'\uc744 \ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n5. \uccad\uc57d\ucca0\ud68c\uc640 \ud658\ubd88\uc740 \u300c\uc804\uc790\uc0c1\uac70\ub798 \ub4f1\uc5d0\uc11c\uc758 \uc18c\ube44\uc790\ubcf4\ud638\uc5d0 \uad00\ud55c \ubc95\ub960\u300d\uacfc \uad6c\uae00 Play \uc758 \ud658\ubd88 \uc815\ucc45\uc5d0 \ub530\ub985\ub2c8\ub2e4.\n\n## \uc81c4\uc870 (\uc774\uc6a9 \uc790\uaca9\uacfc \ub3d9\uc758)\n1. \ub9cc 14\uc138 \ubbf8\ub9cc \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc704\uce58\ub97c \ubcf4\ub294 \ubcf4\ud638\uc790\ub294 \uadf8 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ubc95\uc815\ub300\ub9ac\uc778(\uce5c\uad8c\uc790\u00b7\ud6c4\uacac\uc778)\uc774\uc5b4\uc57c \ud569\ub2c8\ub2e4. \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubcf4\uae30 \uc804\uc5d0 \uc571\uc5d0\uc11c \"(\ub9cc 14\uc138 \ubbf8\ub9cc\uc774\uba74) \ubc95\uc815\ub300\ub9ac\uc778\uc774\uba70 \uac00\uc871\uad6c\uc131\uc6d0\uc740 \ub9cc 13\uc138 \uc774\uc0c1\uc774\uace0, \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uc54c\ub838\ub2e4\"\ub294 \uc0ac\ud56d\uc744 \ud655\uc778\ud558\uba70, \ud655\uc778\ud55c \uc2dc\uac01\uc774 \uae30\ub85d\ub429\ub2c8\ub2e4. \uc0ac\uc2e4\uacfc \ub2e4\ub974\uba74 \uc774\uc6a9\uc774 \uc81c\ud55c\ub418\uace0 \uadf8 \ucc45\uc784\uc740 \ubcf4\ud638\uc790\uc5d0\uac8c \uc788\uc2b5\ub2c8\ub2e4.\n2. \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc744 \ucc98\uc74c \ucf24 \ub54c **\ubcf4\ud638\uc790\uc758 \ub3d9\uc758\uc640 \uac00\uc871\uad6c\uc131\uc6d0 \ubcf8\uc778\uc758 \ub3d9\uc758\ub97c \ubaa8\ub450** \ubc1b\uc2b5\ub2c8\ub2e4. \ub458 \uc911 \ud558\ub098\ub77c\ub3c4 \uc5c6\uc73c\uba74 \uc704\uce58 \uacf5\uc720\ub294 \uc2dc\uc791\ub418\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n3. \uc11c\ube44\uc2a4\ub294 **\ub9cc 13\uc138 \uc774\uc0c1**\uc758 \uac00\uc871\uad6c\uc131\uc6d0\ub9cc \uc774\uc6a9\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4. \ub9cc 12\uc138 \uc774\ud558\uc5d0 \ub300\ud574\uc11c\ub294 \uc81c\uacf5\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n4. \ub3d9\uc758\ub294 \uc124\uc815\uc5d0\uc11c \uc5b8\uc81c\ub4e0\uc9c0 \ucca0\ud68c\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4. \uc77c\ubd80(\uc608: \uc81c3\uc790 \uc81c\uacf5)\ub9cc \ucca0\ud68c\ud560 \uc218\ub3c4 \uc788\uc2b5\ub2c8\ub2e4.\n\n## \uc81c5\uc870 (\uac1c\uc778\uc704\uce58\uc815\ubcf4\uc758 \uc218\uc9d1\u00b7\uc774\uc6a9\u00b7\uc81c\uacf5)\n1. \uc218\uc9d1 \ubc29\ubc95: \uac00\uc871\uad6c\uc131\uc6d0 \ud734\ub300\ud3f0\uc758 \uc704\uce58 \uc13c\uc11c(GPS \ub4f1)\ub85c \uc571\uc774 \uc9c1\uc811 \uce21\uc815\ud569\ub2c8\ub2e4.\n2. \uc774\uc6a9 \ubaa9\uc801: \uc5f0\uacb0\ub41c \ubcf4\ud638\uc790\uc5d0\uac8c \uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \ubcf4\uc5ec \uc8fc\uace0 \uc548\uc804 \uc54c\ub9bc\uc744 \ubcf4\ub0b4\uae30 \uc704\ud574\uc11c\uc785\ub2c8\ub2e4. \ub2e4\ub978 \ubaa9\uc801\uc73c\ub85c \uc4f0\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n3. \uc81c\uacf5: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5f0\uacb0\ud55c \ubcf4\ud638\uc790\uc5d0\uac8c\ub9cc \uc81c\uacf5\ud569\ub2c8\ub2e4. \uc81c\uacf5\ud560 \ub54c\ub9c8\ub2e4 \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc758 \ub9e8 \uc704 \uc904\uacfc \uc54c\ub9bc\uc73c\ub85c \"\ubd80\ubaa8\ub2d8\uc774 \uc9c0\uae08 \ub0b4 \uc704\uce58\ub97c \ubcf4\uace0 \uc788\uc5b4\uc694\"\ub97c \uc54c\ub9bd\ub2c8\ub2e4.\n4. \ubcf4\uc720: \uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68\uc5d0 \uc801\uc740 \uae30\uac04\uc774 \uc9c0\ub098\uba74 \uc9c0\uc6c1\ub2c8\ub2e4.\n5. \uc774\uc6a9\u00b7\uc81c\uacf5 \uc0ac\uc2e4 \ud655\uc778 \uc790\ub8cc(\uc2dc\uac01\u00b7\uac00\uc871\uad6c\uc131\uc6d0\u00b7\ubcf4\ud638\uc790\u00b7\uc885\ub958, \uc88c\ud45c \uc5c6\uc74c)\ub294 \ubc95\ub839\uc5d0 \ub530\ub77c \uc57d 200\uc77c \ubcf4\uad00\ud569\ub2c8\ub2e4.\n\n## \uc81c6\uc870 (\ubcf4\ud638\uc790\uc758 \uc758\ubb34)\n1. \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc548\uc804\uc744 \uc704\ud55c \ubaa9\uc801\uc73c\ub85c\ub9cc \uc11c\ube44\uc2a4\ub97c \uc0ac\uc6a9\ud558\uace0, \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc544\ub2cc \uc0ac\ub78c(\ubc30\uc6b0\uc790\u00b7\uc5f0\uc778\u00b7\uc9c1\uc7a5 \ub3d9\ub8cc \ub4f1)\uc758 \uc704\uce58\ub97c \ubab0\ub798 \ud655\uc778\ud558\ub294 \ub370 \uc4f0\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n2. \uac00\uc871\uad6c\uc131\uc6d0\uc758 \ub098\uc774\uc640 \uc131\uc219\ub3c4\uc5d0 \ub9de\uac8c \uc704\uce58 \ud655\uc778\uc758 \uc774\uc720\uc640 \ubc29\uc2dd\uc744 \uac00\uc871\uad6c\uc131\uc6d0\uacfc \uc774\uc57c\uae30\ud569\ub2c8\ub2e4.\n3. \uc5bb\uc740 \uc704\uce58\uc815\ubcf4\ub97c \uc81c3\uc790\uc5d0\uac8c \uacf5\uac1c\u00b7\uc804\ub2ec\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n\n## \uc81c7\uc870 (\uc6b4\uc601\uc790\uc758 \uc758\ubb34)\n1. \uac1c\uc778\uc704\uce58\uc815\ubcf4\ub97c \ubaa9\uc801 \ubc16\uc5d0 \uc4f0\uac70\ub098 \ub3d9\uc758 \uc5c6\uc774 \uc81c3\uc790\uc5d0\uac8c \uc81c\uacf5\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.\n2. \uac1c\uc778\uc704\uce58\uc815\ubcf4\ub97c \uc548\uc804\ud558\uac8c \uc9c0\ud0a4\uae30 \uc704\ud574 \uae30\uc220\uc801\u00b7\uad00\ub9ac\uc801 \uc870\uce58\ub97c \ud569\ub2c8\ub2e4.\n3. \uac1c\uc778\uc704\uce58\uc815\ubcf4 \uad00\ub828 \ubd88\ub9cc\u00b7\uc694\uccad\uc740 {{OP_CONTACT}}\uc5d0\uc11c \ubc1b\uace0 \uc2e0\uc18d\ud788 \ucc98\ub9ac\ud569\ub2c8\ub2e4.\n\n## \uc81c8\uc870 (\uc11c\ube44\uc2a4\uc758 \ud55c\uacc4)\n1. \uc704\uce58\ub294 GPS\u00b7\ub124\ud2b8\uc6cc\ud06c \uc0c1\ud0dc\uc5d0 \ub530\ub77c \uc624\ucc28\uac00 \uc788\uac70\ub098 \ub2a6\uc744 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n2. \uc11c\ube44\uc2a4\ub294 \uc548\uc804\uc744 \ub3d5\ub294 \ubcf4\uc870 \uc218\ub2e8\uc774\uba70, \uc0ac\uace0\u00b7\uc2e4\uc885 \ub4f1 \uae34\uae09 \uc0c1\ud669\uc5d0\uc11c\ub294 **112\u00b7119\uc5d0 \uba3c\uc800 \uc2e0\uace0**\ud574\uc57c \ud569\ub2c8\ub2e4.\n3. \ud734\ub300\ud3f0 \uaebc\uc9d0\u00b7\uc808\uc804\u00b7\uad8c\ud55c \uac70\ubd80\u00b7\ud1b5\uc2e0 \ubd88\ub7c9\uc73c\ub85c \uc704\uce58\uac00 \uc624\uc9c0 \uc54a\uc744 \uc218 \uc788\uc2b5\ub2c8\ub2e4.\n\n## \uc81c9\uc870 (\uc11c\ube44\uc2a4 \uc911\ub2e8\u00b7\uc885\ub8cc)\n\uc6b4\uc601\uc790\ub294 \uc810\uac80\u00b7\uc7a5\uc560\u00b7\uc0ac\uc5c5 \uc0ac\uc815\uc73c\ub85c \uc11c\ube44\uc2a4\ub97c \uc911\ub2e8\ud560 \uc218 \uc788\uc73c\uba70, \ubbf8\ub9ac \uc54c\ub9bd\ub2c8\ub2e4. \uc885\ub8cc\ud560 \ub54c\ub294 30\uc77c \uc804\uc5d0 \uc54c\ub9ac\uace0 \uc790\ub8cc\ub97c \uc9c0\uc6c1\ub2c8\ub2e4.\n\n## \uc81c10\uc870 (\uc5f0\uacb0 \ud574\uc81c\uc640 \ud0c8\ud1f4)\n\ubcf4\ud638\uc790\uc640 \uac00\uc871\uad6c\uc131\uc6d0\uc740 \uc5b8\uc81c\ub4e0 \uc5f0\uacb0\uc744 \ub04a\uc744 \uc218 \uc788\uace0, \ub04a\uc73c\uba74 \ud574\ub2f9 \uac00\uc871\uad6c\uc131\uc6d0\uc758 \uc704\uce58 \uad00\ub828 \uc790\ub8cc\uac00 \uc989\uc2dc \uc0ad\uc81c\ub429\ub2c8\ub2e4.\n\n## \uc81c11\uc870 (\uc190\ud574\ubc30\uc0c1\u00b7\uba74\ucc45)\n\uc6b4\uc601\uc790\uc758 \uace0\uc758\u00b7\uacfc\uc2e4\ub85c \uc774\uc6a9\uc790\uc5d0\uac8c \uc190\ud574\uac00 \uc0dd\uae30\uba74 \ubc95\ub839\uc5d0 \ub530\ub77c \ubc30\uc0c1\ud569\ub2c8\ub2e4. \ucc9c\uc7ac\uc9c0\ubcc0\u00b7\ud1b5\uc2e0\uc0ac \uc7a5\uc560 \ub4f1 \uc6b4\uc601\uc790\uac00 \ud1b5\uc81c\ud560 \uc218 \uc5c6\ub294 \uc0ac\uc720\ub294 \ucc45\uc784\uc774 \uc81c\ud55c\ub429\ub2c8\ub2e4.\n\n## \uc81c12\uc870 (\ubd84\uc7c1 \ud574\uacb0)\n\uc704\uce58\uc815\ubcf4\uc640 \uad00\ub828\ud55c \ubd84\uc7c1\uc740 \ubc29\uc1a1\ubbf8\ub514\uc5b4\ud1b5\uc2e0\uc704\uc6d0\ud68c \ub610\ub294 \uac1c\uc778\uc815\ubcf4\ubd84\uc7c1\uc870\uc815\uc704\uc6d0\ud68c\uc5d0 \uc870\uc815\uc744 \uc2e0\uccad\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4. \uad00\ud560 \ubc95\uc6d0\uc740 \ubbfc\uc0ac\uc18c\uc1a1\ubc95\uc5d0 \ub530\ub985\ub2c8\ub2e4.\n\n## \ubd80\uce59\n\uc774 \uc57d\uad00\uc740 {{LEGAL_DATE}}\ubd80\ud130 \uc2dc\ud589\ud569\ub2c8\ub2e4.\n"};
// LEGAL-END
const escH = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inlineMd = (t) => escH(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
/** \uc544\uc8fc \uc791\uc740 \ub9c8\ud06c\ub2e4\uc6b4 \u2192 HTML (\uc81c\ubaa9 \u00b7 \ubaa9\ub85d \u00b7 \ud45c \u00b7 \uc778\uc6a9 \u00b7 \uad75\uac8c\ub9cc) */
function mdHtml(md) {
  const out = []; let list = '', tbl = false, first = true;
  const closeList = () => { if (list) { out.push('</' + list + '>'); list = ''; } };
  const closeTbl = () => { if (tbl) { out.push('</table>'); tbl = false; first = true; } };
  for (const ln of md.split('\n')) {
    if (/^\|/.test(ln)) {
      closeList();
      if (/^\|[\s|:-]+\|?$/.test(ln)) continue;
      const cells = ln.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (!tbl) { out.push('<table>'); tbl = true; first = true; }
      out.push('<tr>' + cells.map((c) => (first ? '<th>' : '<td>') + inlineMd(c) + (first ? '</th>' : '</td>')).join('') + '</tr>'); first = false; continue;
    }
    closeTbl();
    let m;
    if ((m = /^(#{1,3}) (.*)$/.exec(ln))) { closeList(); out.push('<h' + m[1].length + '>' + inlineMd(m[2]) + '</h' + m[1].length + '>'); }
    else if ((m = /^- (.*)$/.exec(ln))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + inlineMd(m[1]) + '</li>'); }
    else if ((m = /^\d+\. (.*)$/.exec(ln))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + inlineMd(m[1]) + '</li>'); }
    else if ((m = /^> (.*)$/.exec(ln))) { closeList(); out.push('<p class="q">' + inlineMd(m[1]) + '</p>'); }
    else if (ln.trim() === '') closeList();
    else { closeList(); out.push('<p>' + inlineMd(ln) + '</p>'); }
  }
  closeList(); closeTbl();
  return out.join('\n');
}
/** /legal/delete \u2014 \ub370\uc774\ud130 \uc0ad\uc81c \uc548\ub0b4(Play \ub370\uc774\ud130 \ubcf4\uc548 \uc591\uc2dd\uc758 "\uc0ad\uc81c \uc694\uccad \ubc29\ubc95" \uc8fc\uc18c). \uc22b\uc790\ub294 docs/legal/01 \ucc98\ub9ac\ubc29\uce68 \ud45c\uc640 \uac19\uac8c \uc720\uc9c0\ud55c\ub2e4. */
const DELETE_MD = [
  '# \uae38\ub3d9\ubb34 \u00b7 \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \ub370\uc774\ud130 \uc0ad\uc81c \uc548\ub0b4',
  '',
  '\uc6b4\uc601\uc790: {{OP_NAME}} \u00b7 \ubb38\uc758: {{OP_CONTACT}}',
  '',
  '## 1. \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac(\uac00\uc871\uad6c\uc131\uc6d0 \uc571)',
  '- **\uc571\uc5d0\uc11c \ubc14\ub85c \uc0ad\uc81c**: \uc124\uc815 \u2192 \uad00\ub9ac \u2192 "\uc5f0\uacb0 \ubaa8\ub450 \ub04a\uae30". \uc11c\ubc84\uc5d0 \uc788\ub294 \ub0b4 \uc704\uce58, \uc9c0\ub09c \uae38, \uba38\ubb38 \uacf3, \ub4f1\ub85d\ud55c \uc7a5\uc18c, \ub300\ud654\u00b7\ubbf8\uc158\u00b7\uc54c\ub9bc \uae30\ub85d\uc774 \uc989\uc2dc \uc0ad\uc81c\ub429\ub2c8\ub2e4.',
  '- **\ucc98\uc74c\ubd80\ud130 \ub2e4\uc2dc**: \uc124\uc815 \u2192 \uad00\ub9ac \u2192 "\ub3d9\uc758 \ucca0\ud68c\ud558\uace0 \ucc98\uc74c\uc73c\ub85c". \uc704\uce58 \uacf5\uc720 \ub3d9\uc758\ub97c \uac70\ub450\uace0 \ucc98\uc74c \ud654\uba74\uc73c\ub85c \ub3cc\uc544\uac11\ub2c8\ub2e4.',
  '- \uc571\ub9cc \uc9c0\uc6b0\uba74 \uc704\uce58 \uc804\uc1a1\uc740 \uba48\ucd94\uc9c0\ub9cc \uc11c\ubc84 \uae30\ub85d\uc740 \uc704 \ubc29\ubc95\uc774\ub098 \uc774\uba54\uc77c \uc694\uccad\uc73c\ub85c \uc9c0\uc6cc\uc57c \ud569\ub2c8\ub2e4.',
  '',
  '## 2. \uae38\ub3d9\ubb34(\ubd80\ubaa8\u00b7\uc77c\ubc18 \uc571)',
  '- \uc791\uc131\ud55c \uac8c\uc2dc\uae00\u00b7\ub313\uae00\uc740 \uc571\uc5d0\uc11c \uc9c1\uc811 \uc0ad\uc81c\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.',
  '- \uc571\uc744 \uc0ad\uc81c\ud558\uba74 \uae30\uae30\uc5d0 \uc800\uc7a5\ub41c \uac1c\uc778 \uc124\uc815\uc774 \ubaa8\ub450 \uc0ad\uc81c\ub429\ub2c8\ub2e4.',
  '- \ub178\uc120 \ubc29 \ub300\ud654\ub294 14\uc77c\uc774 \uc9c0\ub098\uba74 \uc790\ub3d9 \uc0ad\uc81c\ub429\ub2c8\ub2e4.',
  '- \ub3c4\ucc29 \uc624\ucc28 \uae30\ub85d\uc740 \uc774\uc6a9\uc790\ub97c \uc2dd\ubcc4\ud560 \uc218 \uc788\ub294 \uac12\uc774 \uc5c6\uc5b4 \uac1c\ubcc4 \uc0ad\uc81c \uc694\uccad\uc740 \ucc98\ub9ac\ud560 \uc218 \uc5c6\uc73c\uba70, 1\ub144\uc774 \uc9c0\ub098\uba74 \uc790\ub3d9 \uc0ad\uc81c\ub429\ub2c8\ub2e4.',
  '',
  '## 3. \uc774\uba54\uc77c\ub85c \uc694\uccad',
  '{{OP_CONTACT}} \ub85c "\ub370\uc774\ud130 \uc0ad\uc81c \uc694\uccad"\uc744 \ubcf4\ub0b4 \uc8fc\uc138\uc694. \uc571 \uc774\ub984, \uc0ad\uc81c\ub97c \uc6d0\ud558\ub294 \ub0b4\uc6a9, \ubcf8\uc778\uc784\uc744 \ud655\uc778\ud560 \uc218 \uc788\ub294 \uc5f0\uacb0 \uc815\ubcf4\ub97c \uc801\uc5b4 \uc8fc\uc2dc\uba74 10\uc77c \uc548\uc5d0 \ucc98\ub9ac\ud558\uace0 \ub2f5\ubcc0\ub4dc\ub9bd\ub2c8\ub2e4.',
  '',
  '## 4. \uc0ad\uc81c \ub4a4\uc5d0\ub3c4 \uc77c\uc815 \uae30\uac04 \ub0a8\ub294 \uc815\ubcf4',
  '- \uac1c\uc778\uc704\uce58\uc815\ubcf4 \uc774\uc6a9\u00b7\uc81c\uacf5 \uc0ac\uc2e4 \ud655\uc778\uc790\ub8cc(\uc2dc\uac01, \uae30\uae30 \ubc88\ud638, \uc885\ub958\ub9cc \uc788\uace0 \uc88c\ud45c\ub294 \uc5c6\uc74c): \uc704\uce58\uc815\ubcf4\ubc95\uc5d0 \ub530\ub77c \uc57d 200\uc77c \ubcf4\uad00\ud55c \ub4a4 \uc0ad\uc81c\ud569\ub2c8\ub2e4.',
  '- \uad6c\ub3c5 \uc815\ubcf4(\uad6c\ub9e4 \ud1a0\ud070, \uad6c\ub3c5 \uc0c1\ud0dc): \uad6c\ub3c5\uc774 \ub05d\ub09c \ub4a4 \uc57d 13\uac1c\uc6d4 \ubcf4\uad00\ud55c \ub4a4 \uc0ad\uc81c\ud569\ub2c8\ub2e4.',
  ''
].join('\n');
/** /legal, /legal/privacy, /legal/terms \u2014 \ub85c\uadf8\uc778 \uc5c6\uc774 \uc77d\ub294 \uacf5\uac1c \ucabd. \uc6b4\uc601\uc790 \uc815\ubcf4\ub294 \uc6cc\ucee4 \ubcc0\uc218(OP_NAME \u00b7 OP_MGR \u00b7 OP_CONTACT \u00b7 LEGAL_DATE \u00b7 LBS_NO)\ub85c \ucc44\uc6b4\ub2e4. */
function legalPage(url, env) {
  const p = url.pathname.replace(/\/+$/, ''), e = env || {};
  const kind = p === '/legal/privacy' ? 'privacy' : p === '/legal/terms' ? 'terms' : p === '/legal/delete' ? 'delete' : '';
  const css = '<style>body{font-family:-apple-system,"Noto Sans KR",sans-serif;background:#f6f8fb;margin:0;color:#16202e;line-height:1.65}main{max-width:720px;margin:0 auto;padding:20px 18px 60px}h1{font-size:22px}h2{font-size:17px;margin-top:28px}p,li{font-size:14.5px}table{border-collapse:collapse;width:100%;font-size:13px;margin:10px 0}th,td{border:1px solid #d5dbe5;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eaf0f8}.q{background:#fff3cd;border-radius:8px;padding:8px 12px;font-size:13px}code{background:#e9eef6;padding:1px 4px;border-radius:4px}a{color:#1d6fd6}@media(prefers-color-scheme:dark){body{background:#121418;color:#e6ebf2}th{background:#1d2430}th,td{border-color:#2b3441}code{background:#1d2430}a{color:#7db4ff}}</style>';
  const head = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">';
  const page = (title, inner) => new Response(head + '<title>' + title + '</title>' + css + '</head><body><main>' + inner + '</main></body></html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
  if (!kind) return page('\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc57d\uad00', '<h1>\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac</h1><ul><li><a href="/legal/privacy">\uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68</a></li><li><a href="/legal/terms">\uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00</a></li><li><a href="/legal/delete">\ub370\uc774\ud130 \uc0ad\uc81c \uc548\ub0b4</a></li></ul>');
  const val = { OP_NAME: e.OP_NAME, OP_MGR: e.OP_MGR, OP_CONTACT: e.OP_CONTACT, LEGAL_DATE: e.LEGAL_DATE, LEGAL_URL: url.origin + '/legal/privacy' };
  const missing = ['OP_NAME', 'OP_MGR', 'OP_CONTACT', 'LEGAL_DATE'].filter((k) => !val[k]);
  let md = (kind === 'delete' ? DELETE_MD : LEGAL_DOCS[kind]).replace(/\{\{(\w+)\}\}/g, (a, k) => (val[k] ? String(val[k]).slice(0, 200) : '(\uc785\ub825 \uc804)'));
  if (kind === 'terms' && e.LBS_NO) md += '\n- \uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4\uc0ac\uc5c5 \uc2e0\uace0\ubc88\ud638: ' + String(e.LBS_NO).slice(0, 60) + '\n';
  const warn = missing.length ? '<p class="q">\uc6b4\uc601\uc790 \uc815\ubcf4\uac00 \uc544\uc9c1 \ubaa8\ub450 \uc785\ub825\ub418\uc9c0 \uc54a\uc740 \ubb38\uc11c\uc785\ub2c8\ub2e4. (\uc785\ub825 \uc804: ' + missing.join(', ') + ')</p>' : '';
  if (kind === 'delete') return page('\ub370\uc774\ud130 \uc0ad\uc81c \uc548\ub0b4', warn + mdHtml(md) + '<p style="margin-top:28px"><a href="/legal/privacy">\uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68 \ubcf4\uae30</a></p>');
  return page(kind === 'privacy' ? '\uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68' : '\uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00', warn + mdHtml(md) + '<p style="margin-top:28px"><a href="/legal/' + (kind === 'privacy' ? 'terms' : 'privacy') + '">' + (kind === 'privacy' ? '\uc704\uce58\uae30\ubc18\uc11c\ube44\uc2a4 \uc774\uc6a9\uc57d\uad00 \ubcf4\uae30' : '\uac1c\uc778\uc815\ubcf4 \ucc98\ub9ac\ubc29\uce68 \ubcf4\uae30') + '</a></p>');
}
async function handle(req, env, url) {
  const DB = wrapDB(env), now = Date.now(), p = url.pathname, m = req.method;
  if (m === 'GET' && (p === '/legal' || p.startsWith('/legal/'))) return legalPage(url, env);          // s430: \uacf5\uac1c \ucabd(DB \ub97c \uac74\ub4dc\ub9ac\uc9c0 \uc54a\ub294\ub2e4)
  if (m === 'GET' && p === '/ios-test') return new Response(IOS_TEST_PAGE, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });          // s469: \uc544\uc774\ud3f0 \uc2dc\ud5d8 \ud654\uba74(DB \ub97c \uac74\ub4dc\ub9ac\uc9c0 \uc54a\ub294\ub2e4)
  await init(DB);
  billInit(env);
  if (p === '/admin/mx' && m === 'GET' && env.ADMIN_KEY) {          // s431: \uad00\ub9ac\uc790 \uc9c0\ud45c(\ud0a4\uac00 \uc5c6\uc73c\uba74 \uc774 \uae38\uc774 \uc5c6\ub2e4)
    const k = req.headers.get('x-admin-key') || '';
    if (k.length !== String(env.ADMIN_KEY).length || (await sha(k)) !== (await sha(String(env.ADMIN_KEY)))) return bad('\uc5c6\uc5b4\uc694', 404);
    return J({ ok: true, days: await mxRead(DB, +url.searchParams.get('days')) });
  }
  if (p === '/' || p === '/health') return J({ ok: true, name: 'gildongmu-kids', t: now });
  if (p === '/q' && m === 'GET') {              // \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0 QR \uc744 \uae30\ubcf8 \uce74\uba54\ub77c\ub85c \ucc0d\uc73c\uba74 \uc5f4\ub9ac\ub294 \uc548\ub0b4 \ucabd: '\uae38\ub3d9\ubb34\ub85c \uc5f4\uae30' \ud55c \ubc88\uc774\uba74 \ubd80\ubaa8 \uc571\uc774 \ubc14\ub85c \uc5f0\uacb0\ud55c\ub2e4
    const k = String(url.searchParams.get('k') || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 11);
    const deep = 'gildongmu-kids://pair?k=' + k;
    const intent = 'intent://pair?k=' + k + '#Intent;scheme=gildongmu-kids;package=com.dullyyj.subway;end';
    const ios = /iPhone|iPad|iPod/.test(req.headers.get('user-agent') || '');          // s542: \uc544\uc774\ud3f0 \uce74\uba54\ub77c\ub85c \ucc0d\uc73c\uba74 \uc548\ub4dc\ub85c\uc774\ub4dc \uc804\uc6a9 \ub9c1\ud06c \ub300\uc2e0 \uc548\ub0b4\uc640 \ud0a4 \ubcf5\uc0ac
    const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0</title>'
      + '<style>body{font-family:sans-serif;background:#f3f6fb;margin:0;padding:28px 20px;color:#16202e;text-align:center}.c{max-width:420px;margin:40px auto;background:#fff;border-radius:18px;padding:28px 20px;box-shadow:0 2px 14px #0001}'
      + 'h1{font-size:19px;margin:0 0 8px}p{font-size:14px;color:#5b6778;margin:6px 0}.k{font-size:26px;font-weight:700;letter-spacing:2px;margin:18px 0;color:#1d8fe6}.c2{margin-top:12px;border:1px solid #1d8fe6;background:#fff;color:#1d8fe6;font-weight:700;border-radius:12px;padding:12px 18px;font-size:15px}a.b{display:block;background:#1d8fe6;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:15px;margin-top:18px;font-size:16px}</style></head><body><div class="c">'
      + '<h1>\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0</h1><p>\uac00\uc871 \ud3f0\uc758 \uae38\ub3d9\ubb34 \uc571\uc5d0\uc11c \uc5f4\uc5b4 \uc8fc\uc138\uc694</p><div class="k">' + (k || '----- -----') + '</div>'
      + (ios
        ? '<p style="margin-top:14px">\uc544\uc774\ud3f0\uc5d0\uc11c\ub294 \'\uae38\ub3d9\ubb34\ub85c \uc5f4\uae30\'\ub97c \uc4f8 \uc218 \uc5c6\uc5b4\uc694. \uae38\ub3d9\ubb34 \uc571\uc774 \uc788\ub294 \uc548\ub4dc\ub85c\uc774\ub4dc \ud3f0\uc758 \uae38\ub3d9\ubb34 \uc124\uc815 \u2192 \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0\uc5d0 \uc704 \uc2dc\ud06c\ub9bf \ud0a4\ub97c \ub123\uc5b4 \uc8fc\uc138\uc694</p>'
        : '<a class="b" href="' + intent + '">\uae38\ub3d9\ubb34\ub85c \uc5f4\uae30</a><p style="margin-top:16px">\uc571\uc774 \uc5f4\ub9ac\uc9c0 \uc54a\uc73c\uba74 \uae38\ub3d9\ubb34 \uc124\uc815 \u2192 \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \uc5f0\uacb0\uc5d0\uc11c \uc704 \uc2dc\ud06c\ub9bf \ud0a4\ub97c \uc9c1\uc811 \ub123\uc5b4 \uc8fc\uc138\uc694</p>')
      + (k ? '<button class="c2" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + k + '\').then(function(){this.textContent=\'\ubcf5\uc0ac\ud588\uc5b4\uc694\'}.bind(this))">\ud0a4 \ubcf5\uc0ac</button>' : '')
      + '</div></body></html>';
    return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  const body = m === 'POST' ? await req.json().then((b) => (b && typeof b === 'object' && !Array.isArray(b) ? b : {}), () => ({})) : {};          // s543: null \u00b7 \ubc30\uc5f4 \u00b7 \uae00 \ubcf8\ubb38\ub3c4 \ube48 \ubb36\uc74c\uc73c\ub85c(\uc804\uc5d0\ub294 null \uc774\uba74 500)

  if (p === '/reg' && m === 'POST') {          // \uae30\uae30 \ub4f1\ub85d(\ucc98\uc74c \ud55c \ubc88). \uac19\uc740 \uc544\uc774\ub514\ub294 \uac19\uc740 \ube44\ubc00\ub9cc \ub2e4\uc2dc \uc4f8 \uc218 \uc788\ub2e4
    const id = body.id, sec = body.sec, role = body.role;
    if (!okId(id) || !okSec(sec) || (role !== 'c' && role !== 'p')) return bad('\ud615\uc2dd\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694');
    const sh = await sha(sec);
    const ex = await DB.prepare('SELECT sh,role FROM devices WHERE id=?').bind(id).first();
    const pl0 = platOf(body.pl) || platOf(req.headers.get('x-plat'));          // s469: \ucde8\ub4dd\uacbd\ub85c(\uc5c6\uc73c\uba74 g)
    if (ex) {
      if (ex.sh === sh && ex.role === role) { if (role === 'c' && pl0) { try { await platNote(DB, id, pl0); } catch (e) { /* \uc774\uc804 \uac12 \uc720\uc9c0 */ } } return J({ ok: true }); }
      return bad('\uc774\ubbf8 \uc4f0\ub294 \uc544\uc774\ub514\uc608\uc694', 403);
    }
    await DB.prepare('INSERT INTO devices(id,role,sh,t,pl) VALUES(?,?,?,?,?)').bind(id, role, sh, now, role === 'c' && pl0 ? pl0 : 'g').run();
    if (role === 'c' && pl0) platSeen.set(id, pl0);
    await mxAdd(DB, 'reg_' + role, now);
    return J({ ok: true });
  }

  if (p.startsWith('/c/')) {
    const cid = await auth(req, DB, 'c');
    if (!cid) return bad('\uc778\uc99d\uc774 \ud544\uc694\ud574\uc694', 401);
    if (p === '/c/ft' && m === 'POST') return J(await saveFt(DB, cid, body.tk, now));
    if (p === '/c/pair' && m === 'POST') {        // \uc5f0\uacb0 \ube44\ubc00\ud0a4(10\ubd84)
      let code = '';
      const r = crypto.getRandomValues(new Uint8Array(10));
      for (let i = 0; i < 10; i++) { if (i === 5) code += '-'; code += KEYS[r[i] % KEYS.length]; }
      await DB.batch([DB.prepare('DELETE FROM codes WHERE cid=?').bind(cid), DB.prepare('INSERT INTO codes(code,cid,exp) VALUES(?,?,?)').bind(code, cid, now + PAIR_TTL)]);
      return J({ ok: true, code, exp: now + PAIR_TTL });
    }
    if (p === '/c/consent' && m === 'POST') {       // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc5d0\uc11c \ubcf4\ud638\uc790 \u00b7 \ubcf8\uc778 \ub3d9\uc758\ub97c \ub9c8\ucce4\ub2e4(\uc99d\ube59\uc73c\ub85c \ubc84\uc804\uacfc \uc2dc\uac01\ub9cc \ub0a8\uae34\ub2e4)
      const cv = Math.round(+body.v) || 0;
      if (cv < 1 || cv > 99) return bad('\uc798\ubabb\ub41c \uc694\uccad\uc774\uc5d0\uc694');
      await DB.prepare('INSERT INTO cons(cid,v,t) VALUES(?,?,?) ON CONFLICT(cid) DO UPDATE SET v=excluded.v,t=excluded.t').bind(cid, cv, now).run();
      await mxAdd(DB, 'consent_c', now);
      return J({ ok: true });
    }
    if (p === '/c/loc' && m === 'POST') {         // \uc704\uce58\ub294 \uc5f0\uacb0\ub41c \ubd80\ubaa8\uac00 \uc788\uc744 \ub54c\ub9cc, \uac00\uc7a5 \ucd5c\uadfc \ud55c \uac74\ub9cc \uc800\uc7a5(\ubc14\ub85c \uc55e \uc704\uce58\ub3c4 \ud558\ub098 \ub454\ub2e4: \uac00\ub294 \uc911\uc778\uc9c0 \ubcf4\ub824\uace0)
      let la = +body.la, lo = +body.lo;
      const acc = +body.acc || 0;
      if (!(la >= -90 && la <= 90 && lo >= -180 && lo <= 180) || (la === 0 && lo === 0)) return bad('\uc704\uce58\uac00 \ub9de\uc9c0 \uc54a\uc544\uc694');
      const nl = await DB.prepare('SELECT (SELECT COUNT(*) FROM links WHERE cid=?) n, l.la la,l.lo lo,l.acc acc,l.t t,l.dn dn,l.hp hp,l.ap ap,l.mva mva,l.mvo mvo,l.mvt mvt,l.bt bt,l.mt mt,l.ha ha,l.hb hb,l.hat hat FROM (SELECT 1) x LEFT JOIN loc l ON l.cid=?').bind(cid, cid).first();          // s424: \uc5f0\uacb0 \uc218 + \uc774\uc804 \uc704\uce58\ub97c \ud55c \ubc88\uc5d0(\uacb0\uacfc\ub294 \uac19\uace0 DB \ud638\ucd9c\ub9cc 1\ubc88 \uc801\uac8c)
      const n = nl ? nl.n : 0;
      const last = n > 0 && nl && nl.t != null ? nl : null;
      let mtNow = last ? last.mt : 0, lateIn = 0;
      if (n > 0 && Array.isArray(body.tr) && body.tr.length) {          // s587: \uc9c0\ub098\uac04 \uae38 \u2014 \uc544\ub798\uc5d0\uc11c '\uac70\uc758 \uac19\uc740 \uc790\ub9ac'\ub85c \uc77c\ucc0d \ub2f5\ud558\uae30 \uc804\uc5d0 \uba3c\uc800 \ub2f4\ub294\ub2e4(\ud1b5\uc2e0\uc774 \ub04a\uacbc\ub2e4 \ud55c\uaebc\ubc88\uc5d0 \uc640\ub3c4 \uc2dc\uac01\ub300\ub85c). \ub2e4\uc2dc \ubcf4\ub0b8 \uc810\uc740 \uc2dc\uac01\uc73c\ub85c \uac70\ub978\ub2e4
        const lt = (await DB.prepare('SELECT MAX(t1) m FROM trk WHERE cid=?').bind(cid).first() || {}).m || 0, k = trkClean(body.tr, body.tn, now, lt);
        if (k) {
          const w = await DB.prepare('INSERT OR IGNORE INTO trk(cid,t0,t1,pts) VALUES(?,?,?,?)').bind(cid, k.t0, k.t1, k.pts).run();
          if (!(w && w.meta && w.meta.changes > 0)) {          // s589: \uac19\uc740 \uae30\ub85d\uc774 \ub3d9\uc2dc\uc5d0 \ub4e4\uc5b4\uc654\ub2e4 \u2014 \uba3c\uc800 \ub2f4\uae34 \uac83 \ub4a4\uc758 \uc810\ub9cc \ub2f4\ub294\ub2e4
            const l2 = (await DB.prepare('SELECT MAX(t1) m FROM trk WHERE cid=?').bind(cid).first() || {}).m || 0, k2 = trkClean(body.tr, body.tn, now, l2);
            if (k2) await DB.prepare('INSERT OR IGNORE INTO trk(cid,t0,t1,pts) VALUES(?,?,?,?)').bind(cid, k2.t0, k2.t1, k2.pts).run();
          }
          if (k.t0 < now - LATE_MS) lateIn = k.t0;
        }
      }
      // s589: \ub04a\uacbc\ub358 \ub3d9\uc548\uc758 \uae38\uc774 \ub2a6\uac8c \uc654\ub2e4 \u2014 \ub2e4 \uc62c \ub54c\uae4c\uc9c0\ub294 \ub3c4\ucc29 \u00b7 \uba40\uc5b4\uc9d0\uc744 \uc815\ud558\uc9c0 \uc54a\uace0(\uc9c0\uae08 \uc2dc\uac01\uc73c\ub85c \ud2c0\ub9ac\uac8c \uc54c\ub9ac\uc9c0 \uc54a\uac8c), \ub2e4 \uc624\uba74 \uadf8 \uae38\uc5d0\uc11c \ub3c4\ucc29\ud55c \ub54c\ub97c \ucc3e\ub294\ub2e4. mr = \uc571\uc5d0 \ub0a8\uc740 \uc810 \uc218(\uc61b \uc571\uc740 \uc548 \ubcf4\ub0b8\ub2e4 \u2192 \uae38 \uc5c6\uc774 \uc628 \ubcf4\uace0\ub97c '\ub2e4 \uc654\ub2e4'\ub85c \ubcf8\ub2e4)
      const hadLate = n > 0 && (!lateIn || body.mr === 0) ? ((await DB.prepare('SELECT late FROM rtst WHERE cid=?').bind(cid).first()) || {}).late : 0;
      const lateDone = (lateIn && body.mr === 0) || (!!hadLate && (body.mr === undefined ? !(Array.isArray(body.tr) && body.tr.length) : body.mr === 0)), lateHold = (lateIn || !!hadLate) && !lateDone;
      if (lateIn && !lateDone) await DB.prepare('INSERT INTO rtst(cid,dla,dlo,dt,late) VALUES(?,?,?,?,?) ON CONFLICT(cid) DO UPDATE SET late=CASE WHEN rtst.late>0 THEN MIN(rtst.late,excluded.late) ELSE excluded.late END').bind(cid, la, lo, now, lateIn).run();
      let lt = null;
      if (lateDone) {
        await DB.prepare('UPDATE rtst SET late=0 WHERE cid=?').bind(cid).run();
        try { lt = await lateSweep(env, DB, cid, (await DB.prepare('SELECT id,name,la,lo FROM places WHERE cid=?').bind(cid).all()).results || [], la, lo, now, Math.min(hadLate || now, lateIn || now)); } catch (e) { /* \ub2a6\uc740 \ub3c4\ucc29\uc744 \ubabb \ucc3e\uc544\ub3c4 \uc704\uce58\ub294 \ubc1b\ub294\ub2e4 */ }
        if (lt && last && (lt.here || lt.left.includes(last.ap) || lt.left.includes(last.hp))) {
          if (lt.here) { last.ap = lt.here; last.hp = lt.here; } else { if (lt.left.includes(last.ap)) last.ap = ''; if (lt.left.includes(last.hp)) last.hp = ''; }
          await DB.prepare('UPDATE loc SET ap=?,hp=? WHERE cid=?').bind(last.ap || '', last.hp || '', cid).run();
        }
        await bump(DB, cid);
      }
      const wch = n > 0 ? await watchOrCall(DB, cid, now) : null;                   // \uc2e4\uc2dc\uac04 \ubcf4\uae30(s393): \ubcf4\ub294 \uc911\uc774\uba74 \ubcf4\uace0\ub97c \ucd18\ucd18\ud788 \ubc1b\uace0 \uc751\ub2f5\uc5d0 \uc8fc\uae30 \uc885\ub958\ub97c \uc2e4\uc5b4 \uc900\ub2e4
      const bt = Number.isFinite(+body.bt) && +body.bt >= 0 && +body.bt <= 100 ? Math.round(+body.bt) : -1, ch = body.ch ? 1 : 0;
      if (!lateDone && last && now - last.t < (wch ? 1200 : 12000) && hav(last.la, last.lo, la, lo) < (wch ? 2 : 8)) return J({ ok: true, linked: n, same: 1, w: watchCode(wch, last.mt, now) });     // \uac70\uc758 \uac19\uc740 \uc790\ub9ac \u00b7 \ubc29\uae08 \ubcf4\ub0c8\ub2e4 \u2014 \uc4f0\uc9c0\ub3c4 \uc54c\ub9ac\uc9c0\ub3c4 \uc54a\ub294\ub2e4
      if (last && now - last.t < LOC_POOR_FRESH_MS) {   // \ud284 \uc704\uce58 \uac70\ub974\uae30(\uc9c0\ub3c4\uac00 \uac11\uc790\uae30 \uba40\ub9ac \uac14\ub2e4 \uc624\ub294 \uc77c): \u2460 \ubc29\uae08 \ubc1b\uc740 \uac83\ubcf4\ub2e4 \ud6e8\uc52c \ubd80\uc815\ud655\ud55c \uc704\uce58 \u2461 \uba87 \ucd08 \ub9cc\uc5d0 1.5km \ub118\uac8c \uc21c\uac04\uc774\ub3d9\ud55c \uc704\uce58\ub294 \ub36e\uc9c0 \uc54a\ub294\ub2e4(\u2461\ub294 120\ucd08 \uc548\uc5d0 \uadf8 \uadfc\ucc98\uc5d0\uc11c \ub610 \uc624\uba74 \uc9c4\uc9dc\ub85c \ubcf8\ub2e4)
        const dd = hav(last.la, last.lo, la, lo), gap = Math.max(1, (now - last.t) / 1000);
        let skip = acc > LOC_POOR_M && acc > 2 * (last.acc || 0);
        if (!skip && now - last.t < LOC_FRESH_MS && dd > LOC_JUMP_M && dd / gap > LOC_JUMP_MS) {
          const h = locHold.get(cid);
          if (h && now - h.t < LOC_CONFIRM_MS && hav(h.la, h.lo, la, lo) < 300) locHold.delete(cid);
          else { locHold.set(cid, { la, lo, t: now }); skip = true; }
        }
        if (skip) return J({ ok: true, linked: n, same: 1, w: watchCode(wch, last.mt, now) });
        locHold.delete(cid);                       // \uc815\uc0c1 \uc704\uce58\uac00 \uc774\uc5b4\uc84c\ub2e4 \u2014 \ubcf4\ub958\ud574 \ub454 \ud284 \uc704\uce58\ub294 \uc78a\ub294\ub2e4(\uac19\uc740 \ud290\uc774 \ub418\ud480\uc774\ub3fc\ub3c4 \ud655\uc778\uc73c\ub85c \uce58\uc9c0 \uc54a\ub294\ub2e4)
        // s443: \uc81c\uc790\ub9ac \ud754\ub4e4\ub9bc \u2014 \uc624\ucc28\uac00 \ud070(25m \ub118\ub294) \uc704\uce58\uac00 \uc9c1\uc804 \uc704\uce58\uc758 \uc624\ucc28 \uc548\ucabd\uc774\uba74 \uc810\uc744 \uc62e\uae30\uc9c0 \uc54a\ub294\ub2e4(\uc544\ub798 \ud750\ub984\uc740 \uadf8\ub300\ub85c \uc774\uc5b4\uc838 \uc2dc\uac01 \u00b7 \ubc30\ud130\ub9ac \u00b7 \uac00\ub9cc\ud788 \uc788\uc74c \ud310\uc815\uc740 \uc0c8\ub85c \ub41c\ub2e4)
        if (acc > LOC_STAY_ACC_M && acc <= LOC_POOR_M && dd < Math.min(LOC_STAY_MAX_M, LOC_STAY_K * acc)) { la = last.la; lo = last.lo; }
      }
      let slowOk = false;
      if (n > 0) {
        const lcols = [], lvals = [];                                       // \uac19\uc740 \uc694\uccad\uc5d0\uc11c loc \uc758 \ub2e4\ub978 \uce78\uc744 \uc5ec\ub7ec \ubc88 \ubc14\uafb8\ub358 \uac83\uc744 \ubaa8\uc544 \ud55c \ubc88\uc5d0 \uc4f4\ub2e4
        const lset = (c, v) => { lcols.push(c); for (const x of v) lvals.push(x); };
        await DB.prepare('INSERT INTO loc(cid,la,lo,acc,t,bt,ch) VALUES(?,?,?,?,?,?,?) ON CONFLICT(cid) DO UPDATE SET bt=excluded.bt,ch=excluded.ch,pla=CASE WHEN excluded.t-loc.t>=20000 THEN loc.la ELSE loc.pla END, plo=CASE WHEN excluded.t-loc.t>=20000 THEN loc.lo ELSE loc.plo END, plt=CASE WHEN excluded.t-loc.t>=20000 THEN loc.t ELSE loc.plt END, la=excluded.la,lo=excluded.lo,acc=excluded.acc,t=excluded.t').bind(cid, la, lo, acc, now, bt, ch).run();
        if (acc <= 60) {                                                       // \uc6c0\uc9c1\uc784 \u00b7 \uac00\ub294 \ubc29\ud5a5: \uae30\uc900\uc810\uc5d0\uc11c max(8m, \uc624\ucc28) \ub118\uac8c \ubc97\uc5b4\ub098\uba74 \uc6c0\uc9c1\uc774\ub294 \uc911 + \ubc29\ud5a5 \uacc4\uc0b0(\uac77\ub294 \uc18d\ub3c4\ub85c 2.5\ucd08\ub9c8\ub2e4 \ubcf4\uace0\ud574\ub3c4 \uc7a1\ud78c\ub2e4). 25\ucd08 \ub118\uac8c \uc81c\uc790\ub9ac\uba74 \uae30\uc900\uc810\uc744 \uc0c8\ub85c \uc7a1\ub294\ub2e4
          if (!last || !last.hat) lset('ha=?,hb=?,hat=?', [la, lo, now]);
          else if (hav(last.ha, last.hb, la, lo) >= Math.max(8, acc)) { mtNow = now; lset('hd=?,hdt=?,mt=?,ha=?,hb=?,hat=?', [bearing(last.ha, last.hb, la, lo), now, now, la, lo, now]); }
          else if (now - last.hat > 25000) lset('ha=?,hb=?,hat=?', [la, lo, now]);
        }
        if (bt >= 0 && bt <= BATT_LOW && !ch && (!last || last.bt < 0 || last.bt > BATT_LOW || now - last.t > 30 * 60000)) later(battAlert(env, DB, cid, bt, now));
        let pls2 = await tripsSync(DB, cid, now);
        if (!pls2) pls2 = (await DB.prepare('SELECT id,name,la,lo FROM places WHERE cid=?').bind(cid).all()).results || [];          // \uae30\uc5b5\ub9cc \ubcf4\uace0 \uc9c0\ub098\uac04 \uacbd\uc6b0\ub294 \uc608\uc804\ucc98\ub7fc \uc9c1\uc811 \uc77d\ub294\ub2e4(\ubc29\uae08 \ub4f1\ub85d\ud55c \uc7a5\uc18c\ub97c \ub193\uce58\uc9c0 \uc54a\uac8c)
        const trs = await todayTrips(DB, cid, now);
        const tr = lateHold ? [] : trs.filter((r) => !r.ta && hav(la, lo, r.la, r.lo) <= HERE_M);   // \uc7a5\uc18c 150m \uc548\uc5d0 \ub4e4\uc5b4\uc130\ub2e4 \u2014 \ub3c4\ucc29 \uc2dc\uac01 \uae30\ub85d
        if (tr.length) await DB.batch(tr.map((r) => DB.prepare('UPDATE trips SET ta=? WHERE id=? AND ta=0').bind(now, r.id)));
        // '\ubb50\ud558\ub2c8?' \uae30\ub85d: \ub4f1\ub85d \uc7a5\uc18c 150m \uc548\uc5d0 \ub4e4\uc5b4\uc624\uac70\ub098(\uadfc\ucc98) \ubc97\uc5b4\ub098\uba74(210m \ubc16 \u2014 \ud754\ub4e4\ub9bc\uc73c\ub85c \ub4e4\ub77d\uac70\ub9ac\uc9c0 \uc54a\uac8c), \ub3d9\ub124 \uc774\ub984\uc774 \ubc14\ub00c\uba74 \ud55c \uc904
        const dn = String(body.dn || '').replace(/\s+/g, ' ').trim().slice(0, 20), ohp = last ? last.hp || '' : '', odn = last ? last.dn || '' : '';
        let hp = '', hn = '', bd = HERE_M + 1;
        for (const q of pls2) { const dd = hav(la, lo, q.la, q.lo); if (dd <= HERE_M && dd < bd) { bd = dd; hp = q.id; hn = q.name; } }
        const oq = ohp ? pls2.find((q) => q.id === ohp) : null;
        if (oq && hav(la, lo, oq.la, oq.lo) <= HERE_M + 60) { hp = oq.id; hn = oq.name; }
        if (lateHold) hp = ohp;
        if (hp !== ohp || (dn && dn !== odn)) lset('dn=?,hp=?', [dn || odn, hp]);
        // \uc774\ub3d9 \uc774\ub825: \ud55c \uc810 \uc313\uae30(\uc624\ucc28\uac00 \ud070 \uc704\uce58\ub294 \uac74\ub108\ub700) + \ub9ce\uc774 \uc6c0\uc9c1\uc600\uc73c\uba74 '\uc774\ub3d9 \uc911' \ud65c\ub3d9 \uc904
        if (acc <= 150 && !body.tv) {          // tv 1(\uc0c8 \uc571)\uc740 \uae38\uc744 \ub530\ub85c(tr) \ubcf4\ub0b8\ub2e4
          const cr = await DB.prepare('SELECT la,lo FROM locs WHERE cid=? ORDER BY id DESC LIMIT 1').bind(cid).first();
          if (!cr || hav(cr.la, cr.lo, la, lo) >= Math.max(CRUMB_M, acc)) await DB.prepare('INSERT INTO locs(cid,la,lo,t) VALUES(?,?,?,?)').bind(cid, la, lo, now).run();
        }
        let arrNow = false, arrCall = null;                                 // \uc774\ubc88 \ubcf4\uace0\ub85c \ub3c4\ucc29\ud588\ub2e4 \u2014 \uac19\uc774 \ubcf4\ub0b4\ub824\ub358 '\uadfc\ucc98\uc5d0 \uc654\uc5b4\uc694' \uc54c\ub9bc\uc740 \uac74\ub108\ub6f4\ub2e4
        if (acc <= 60 && !lateHold) {                                       // \ub3c4\ucc29: \ub4f1\ub85d \uc7a5\uc18c 50m \uc548(\uc624\ucc28 60m \uc774\ud558\uc778 \uc704\uce58\ub9cc)\uc5d0 \ub4e4\uc5b4\uc11c\uba74 \ub3c4\ucc29 \u2014 80m \ub118\uac8c \ubc97\uc5b4\ub098\uc57c \ub2e4\uc2dc \ub3c4\ucc29\ud560 \uc218 \uc788\ub2e4
          const oap = last ? last.ap || '' : '';
          let ap = '', an = '', ad = ARR_AUTO_M + 1;
          for (const q of pls2) { const dd = hav(la, lo, q.la, q.lo); if (dd <= ARR_AUTO_M && dd < ad) { ad = dd; ap = q.id; an = q.name; } }
          const oaq = oap ? pls2.find((q) => q.id === oap) : null;
          if (oaq && hav(la, lo, oaq.la, oaq.lo) <= ARR_AUTO_M + 30) { ap = oaq.id; an = oaq.name; }
          if (ap !== oap) {
            lset('ap=?', [ap]);
            if (ap) { arrNow = true; arrCall = () => later(arriveAuto(env, DB, cid, ap, an, now)); }
          }
        }
        let mvDm = 0;                                                       // \uc774\ub3d9 \uae30\ub85d \uae30\uc900\uc810(mva\u2026) \uac31\uc2e0\ub3c4 \uc5ec\uae30\uc11c \ud568\uaed8 \ubaa8\uc740\ub2e4 \u2014 \ud65c\ub3d9 \uc904\uc740 \uc544\ub798\uc5d0\uc11c \ub0a8\uae34\ub2e4
        if (acc <= 150) {
          if (!last || !last.mvt) lset('mva=?,mvo=?,mvt=?', [la, lo, now]);
          else { const dm = hav(last.mva, last.mvo, la, lo); if (dm >= MV_EV_M && now - last.mvt >= MV_EV_GAP) { mvDm = dm; lset('mva=?,mvo=?,mvt=?', [la, lo, now]); } }
        }
        if (lcols.length) await DB.prepare('UPDATE loc SET ' + lcols.join(',') + ' WHERE cid=?').bind(...lvals, cid).run();      // s426: \uc704\uce58 \ud45c \uac31\uc2e0\uc744 \ud55c \ubb38\uc7a5\uc73c\ub85c(\uc608\uc804\uc5d4 \ucd5c\ub300 5\ubc88 \ub530\ub85c)
        if (arrCall) arrCall();
        let rtSaved = false;
        if (acc <= 150) { try { rtSaved = await routeStep(env, DB, cid, la, lo, now, last ? last.t : 0, hn || dn || odn, lateHold); } catch (e) { /* \uacbd\ub85c \ubcf4\uad00\uc774 \uc704\uce58 \uc800\uc7a5\uc744 \ub9c9\uc9c0 \uc54a\ub294\ub2e4 */ } }
        let evd = false;
        if (hp !== ohp) {
          if (hp) { await ev(DB, cid, 'at', hn, now); evd = true; if (!arrNow) later(zoneAlert(env, DB, cid, 'at', hp, hn, now)); }
          else if (oq) { await ev(DB, cid, 'lv', oq.name, now); evd = true; later(zoneAlert(env, DB, cid, 'lv', oq.id, oq.name, now)); }
        }
        else if (last && dn && dn !== odn) { await ev(DB, cid, 'loc', dn, now); evd = true; }
        if (mvDm && !evd) { await ev(DB, cid, 'mv', ((dn || odn) ? (dn || odn) + ' \u00b7 ' : '') + fmtDist(mvDm), now); evd = true; }
        if (rtSaved) { await bump(DB, cid); evd = true; }                 // \uc9c0\ub09c \uacbd\ub85c\uac00 \ud558\ub098 \ub298\uc5c8\ub2e4 \u2014 \ubd80\ubaa8 \ud654\uba74\uc758 '\uc9c0\ub09c \uacbd\ub85c' \uc904\uc774 \ubc14\ub85c \ubc14\ub010\ub2e4
        if (!evd) {                                  // \uc81c\uc790\ub9ac(15m \uc548)\uc5d0\uc11c \ubcf4\ub0b8 \uc704\uce58\ub294 1\ubd84\uc5d0 \ud55c \ubc88\ub9cc \ubd80\ubaa8 \ud654\uba74\uc744 \uae68\uc6b4\ub2e4 \u2014 \uac00\ub9cc\ud788 \uc788\uc744 \ub54c \ud654\uba74\uc774 \uacc4\uc18d \ub2e4\uc2dc \uadf8\ub824\uc9c0\uc9c0 \uc54a\uac8c
          const lb = locBumpAt.get(cid) || 0;
          if (wch && ((last ? hav(last.la, last.lo, la, lo) : 1e9) >= 15 || now - lb >= 1500)) { locBumpAt.set(cid, now); await bump(DB, cid); }      // s426: \ubd80\ubaa8\uac00 \uac00\uc871 \ud654\uba74\uc744 \ubcf4\ub294 \uc911\uc77c \ub54c\ub9cc \uae68\uc6b4\ub2e4(1.5\ucd08\ub9c8\ub2e4). \uc544\ubb34\ub3c4 \uc548 \ubcf4\uba74 \uc4f0\uc9c0 \uc54a\ub294\ub2e4 \u2014 \ubd80\ubaa8\uac00 \uc571\uc744 \uc5f4\uba74 \uc5b4\ucc28\ud53c \ud604\uc7ac \uc704\uce58\ub97c \uc0c8\ub85c \ubc1b\ub294\ub2e4
        }
        if (!wch && acc <= 150 && last && hav(last.la, last.lo, la, lo) < 100 && (!mtNow || now - mtNow >= SLOW_STILL_MS)) {      // s426: \uac00\ub9cc\ud788 \uc788\ub2e4 \u2192 \uc7a5\uc18c\u00b7\uc57d\uc18d\uacfc \uba40\uba74 \ubcf4\uace0 \uc8fc\uae30\ub97c \ub298\ub824\ub3c4 \ub41c\ub2e4
          slowOk = !pls2.some((q) => hav(la, lo, q.la, q.lo) <= SLOW_PLACE_M) && !trs.some((r) => { if (r.tc) return false; const eta = etaOf(r, now); return now >= eta - SLOW_LEAD_MS && now < eta + STAY; });
        }
      }
      let sl = 0;                                   // s426: \ubcf4\uace0 \uc8fc\uae30\ub97c \ub298\ub824\ub3c4 \ub418\ub294 \ub54c(\uc544\ub798 \uc870\uac74\uc774 \ubaa8\ub450 \ub9de\uc744 \ub54c\ub9cc). \ud558\ub098\ub77c\ub3c4 \uc5b4\uae0b\ub098\uba74 \uc6d0\ub798 \uc8fc\uae30.
      if (n > 0 && !wch && acc <= 150 && slowOk) sl = 1;
      return J(sl ? { ok: true, linked: n, w: watchCode(wch, mtNow, now), sl: 1 } : { ok: true, linked: n, w: watchCode(wch, mtNow, now) });
    }
    if (p === '/c/ev' && m === 'POST') {          // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc54c\ub9ac\ub294 \ud65c\ub3d9(\ubc25 \u00b7 \ub180\uae30 \u00b7 \uacf5\ubd80 \u00b7 \uc7a0 \u00b7 \uc751\uac00) \u2014 \uc5f0\uacb0\ub41c \ubd80\ubaa8\uac00 \uc788\uc744 \ub54c\ub9cc, \uac19\uc740 \uc77c\uc740 60\ucd08\uc5d0 \ud55c \ubc88\ub9cc
      const k = String(body.k || ''), x = String(body.x || '').replace(/\s+/g, ' ').trim().slice(0, 12);
      if (['play', 'study', 'sleep', 'poop'].includes(k)) return J({ ok: true, linked: await linkedCount(DB, cid) });      // \uc61b \uc571: \uce5c\uad6c\ub4e4 \ud589\ub3d9\uc740 \ub354 \uc774\uc0c1 \uae30\ub85d\ud558\uc9c0 \uc54a\ub294\ub2e4
      if (!EVK.has(k) || !x) return bad('\ud615\uc2dd\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694');
      const n = await linkedCount(DB, cid);
      if (n > 0 && !(await DB.prepare('SELECT 1 a FROM evs WHERE cid=? AND k=? AND x=? AND t>? LIMIT 1').bind(cid, k, x, now - 60000).first())) await ev(DB, cid, k, x, now);
      return J({ ok: true, linked: n });
    }
    if (p === '/c/wear' && m === 'POST') {        // s423: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uafb8\ubbfc \ubaa8\uc2b5\uc744 \uc54c\ub9b0\ub2e4 \u2014 \ubc14\ub010 \ub54c\ub9cc \uc800\uc7a5\ud558\uace0 \uc5f0\uacb0\ub41c \ubd80\ubaa8 \uc571\uc5d0 \uc870\uc6a9\ud55c \uc54c\ub9bc
      const w = String(body.w || '');
      if (!wearOk(w)) return bad('\ud615\uc2dd\uc774 \ub9de\uc9c0 \uc54a\uc544\uc694');
      const old = await DB.prepare('SELECT w FROM wear WHERE cid=?').bind(cid).first();
      if (!old || old.w !== w) {
        await DB.prepare('INSERT INTO wear(cid,w,t) VALUES(?,?,?) ON CONFLICT(cid) DO UPDATE SET w=excluded.w,t=excluded.t').bind(cid, w, now).run();
        if ((await linkedCount(DB, cid)) > 0) later(wearPush(env, DB, cid, w));
      }
      return J({ ok: true });
    }
    if (p === '/c/call' && m === 'POST') {        // \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uae34\uae09 \ud638\ucd9c \u00b7 \uc548\uc804\ud558\uac8c \ub3c4\ucc29 \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \ub97c \ub204\ub978\ub2e4(op:'cancel' \uc740 \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \ucde8\uc18c)
      const r = await callRequest(env, DB, cid, body, now);
      return r.err ? bad(r.err) : J(r);
    }
    if (p === '/c/share' && m === 'POST') {       // \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc704\uce58 \uacf5\uc720\ub97c \ucf1c\uace0 \ub048\ub2e4\uace0 \uc54c\ub9b0\ub2e4 \u2014 \ub044\uba74 \ubd80\ubaa8\uc5d0\uac8c \uc54c\ub9ac\uace0, \ub048 \ub3d9\uc548\uc740 '\uc704\uce58 \ub04a\uae40' \uc54c\ub9bc\uc744 \ubcf4\ub0b4\uc9c0 \uc54a\ub294\ub2e4
      const on = body.on ? 1 : 0;
      await DB.prepare('INSERT OR IGNORE INTO cst(cid) VALUES(?)').bind(cid).run();
      const prev = ((await DB.prepare('SELECT sh FROM cst WHERE cid=?').bind(cid).first()) || { sh: 1 }).sh;
      await DB.prepare('UPDATE cst SET sh=?,stl=0 WHERE cid=?').bind(on, cid).run();
      if (prev !== on && (await linkedCount(DB, cid)) > 0) {
        await bump(DB, cid);
        later(notifyParents(env, DB, cid, (nm) => ({ k: 'share', title: '\uae38\ub3d9\ubb34', body: who(nm) + (on ? ' \uc704\uce58 \uacf5\uc720\ub97c \ub2e4\uc2dc \ucf30\uc5b4\uc694' : ' \uc704\uce58 \uacf5\uc720\ub97c \uaed0\uc5b4\uc694'), tag: 'share' })));
      }
      return J({ ok: true });
    }
    if (p === '/c/perm' && m === 'POST') {        // s588: \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc758 \uc704\uce58 \uad8c\ud55c \uc0c1\ud0dc \u2014 \uc704\uce58\uac00 \uc548 \uc624\ub294 \uae4c\ub2ed\uc744 \uac00\uc871 \ud654\uba74\uc5d0 \uadf8\ub300\ub85c \ubcf4\uc5ec \uc900\ub2e4
      const why = typeof body.s === 'string' && LOC_WHY[body.s] ? body.s : '';
      await DB.prepare('INSERT OR IGNORE INTO cst(cid) VALUES(?)').bind(cid).run();
      const was = ((await DB.prepare('SELECT why FROM cst WHERE cid=?').bind(cid).first()) || { why: '' }).why || '';
      if (was === why) return J({ ok: true });
      await DB.prepare('UPDATE cst SET why=?,whyt=? WHERE cid=?').bind(why, now, cid).run();
      if ((await linkedCount(DB, cid)) > 0) {
        await bump(DB, cid);
        const cut0 = (x) => x === 'no' || x === 'gps' || x === 'crs';
        if (cut0(why) && !cut0(was)) later(notifyParents(env, DB, cid, (nm) => ({ k: 'share', title: '\uae38\ub3d9\ubb34', body: (nm || '\uac00\uc871\uad6c\uc131\uc6d0') + ' ' + LOC_WHY[why] + '. \ucf24 \ub54c\uae4c\uc9c0 \uc704\uce58\uac00 \uc624\uc9c0 \uc54a\uc544\uc694', tag: 'share' })));          // \uc704\uce58\uac00 \uc544\uc608 \uc548 \uc624\uac8c \ub41c \ub54c\ub9cc \uc54c\ub9b0\ub2e4
      }
      return J({ ok: true });
    }
    if (p === '/c/fb' && m === 'POST') {          // s588: \uc758\uacac \ubcf4\ub0b4\uae30 \u2014 \uae00\uacfc \uc571 \ubc84\uc804\ub9cc \ub0a8\uae34\ub2e4(\uae30\uae30 \ubc88\ud638\ub294 \ub0a8\uae30\uc9c0 \uc54a\ub294\ub2e4)
      const x = typeof body.x === 'string' ? body.x.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, FB_MAX) : '';
      if (!x) return bad('\uc758\uacac\uc744 \uc801\uc5b4 \uc8fc\uc138\uc694');
      const h = (await sha('fb:' + kstParts(now).ds + ':' + cid)).slice(0, 16);          // \ub0a0\ub9c8\ub2e4 \ubc14\ub00c\ub294 \ud45c\uc2dc \u2014 \ud558\ub8e8\uc5d0 \uba87 \ubc88 \ubcf4\ub0c8\ub294\uc9c0\ub9cc \uc13c\ub2e4
      const n = ((await DB.prepare('SELECT COUNT(*) n FROM fb WHERE h=?').bind(h).first()) || { n: 0 }).n;
      if (n >= FB_DAY) return bad('\uc624\ub298\uc740 \uc758\uacac\uc744 \ub9ce\uc774 \ubcf4\ub0c8\uc5b4\uc694. \ub0b4\uc77c \ub2e4\uc2dc \ubcf4\ub0b4 \uc8fc\uc138\uc694', 429);
      const dup = await DB.prepare('SELECT id FROM fb WHERE h=? AND x=? LIMIT 1').bind(h, x).first();
      if (!dup) await DB.prepare('INSERT INTO fb(t,h,av,x) VALUES(?,?,?,?)').bind(now, h, String(body.av || '').replace(/[^0-9A-Za-z._-]/g, '').slice(0, 24), x).run();
      return J({ ok: true });
    }
    if (p === '/c/unlink' && m === 'POST') {      // \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5f0\uacb0\uc744 \ub04a\ub294\ub2e4 \u2014 p(\uac00\uc871 \ud45c\uc2dc \ud0a4)\uac00 \uc624\uba74 \uadf8 \uac00\uc871 \ud55c \uba85\ub9cc, \uc5c6\uc73c\uba74 \ubaa8\ub450. \ub0a8\uc740 \uc5f0\uacb0\uc774 \uc5c6\uc73c\uba74 \uac00\uc871 \uae30\ub85d\uc744 \ubaa8\ub450 \uc9c0\uc6b4\ub2e4(s542)
      const ps = (await DB.prepare("SELECT d.id id,d.ft ft FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=?").bind(cid).all()).results || [];
      if (body.p !== undefined && (typeof body.p !== 'string' || !body.p)) return bad('\uc798\ubabb\ub41c \uc694\uccad\uc774\uc5d0\uc694');          // s543: \ud55c \uba85\ub9cc \ub04a\uc73c\ub824\ub358 \uc694\uccad\uc774 \ud615\uc2dd\uc774 \ud2c0\ub824 \ubaa8\ub450 \ub04a\uae30\ub85c \ubc14\ub00c\uc9c0 \uc54a\uac8c
      const one = typeof body.p === 'string' && body.p ? body.p : '';
      const gone = one ? [] : ps;
      if (one) { for (const r of ps) if ((await famKey(r.id)) === one) gone.push(r); if (!gone.length) return J({ ok: true, linked: ps.length }); }
      await DB.batch(gone.map((r) => DB.prepare('DELETE FROM links WHERE cid=? AND pid=?').bind(cid, r.id)));
      const left = await linkedCount(DB, cid);
      if (left === 0) await wipeChild(DB, cid);
      later(pushRows(env, DB, gone.filter((r) => r.ft).map((r) => ({ id: r.id, ft: r.ft, data: { k: 'unlink', cid, title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: '\uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5f0\uacb0\uc744 \ub04a\uc5c8\uc5b4\uc694', tag: 'unlink' } }))));      // s542: \ub04a\uae34 \ubd80\ubaa8\uac00 \uc571\uc744 \uc5f4\uae30 \uc804\uc5d0\ub3c4 \uc548\ub2e4
      await bump(DB, cid);
      return J({ ok: true, linked: left });
    }
    if (p === '/c/state' && m === 'GET') return J(Object.assign({ ok: true, rev: await revOf(DB, cid) }, await childState(DB, cid, now)));
    if (p === '/c/ws' && m === 'GET') {           // s426: \ucd08\uc778\uc885 \uc5f0\uacb0(\ucf1c\uc838 \uc788\uace0 \uc774 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ub300\uc0c1\uc77c \ub54c\ub9cc \u00b7 \uc544\ub2c8\uba74 404 \u2014 \uc571\uc740 \uc608\uc804 \uae34 \ub300\uae30\ub97c \uadf8\ub300\ub85c \uc4f4\ub2e4)
      const hub = wsOn(env, cid) ? famHub(cid) : null;
      if (!hub) return bad('\uc5c6\uc5b4\uc694', 404);
      return hub.fetch(new Request('https://hub/ws', req));
    }
    if (p === '/c/wait' && m === 'GET') {         // \ubc14\ub014 \ub54c\uae4c\uc9c0 \ubd99\ub4e4\uc5b4 \ub450\uc5c8\ub2e4\uac00 \uc0c8 \ubb36\uc74c\uc744 \uc900\ub2e4(\uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \ub298 \uc774\uac78 \uac78\uc5b4 \ub454\ub2e4)
      const since = +url.searchParams.get('since') || 0, tab = url.searchParams.get('tab'), qt = url.searchParams.get('qt');
      if (tab === 'chat' && url.searchParams.get('fg') === '1') await markRd(DB, cid, 'c');      // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uc55e\uc5d0 \ub5a0\uc11c \ub300\ud654 \ud0ed\uc744 \ubcf4\ub294 \uc911(fg=1) = \ubd80\ubaa8 \uae00\uc744 \uc77d\ub294 \uc911
      const ws = wsOn(env, cid), nw = ws && url.searchParams.get('nw') === '1';      // nw=1: \ucd08\uc778\uc885\uc774 \uc774\uc5b4\uc838 \uc788\ub2e4 \u2014 \ubd99\ub4e4\uc9c0 \uc54a\uace0 \uc9c0\uae08 \uac12\uc73c\ub85c \ubc14\ub85c \ub2f5\ud55c\ub2e4
      const rev = nw ? await revOf(DB, cid) : await waitRev(DB, cid, since, now);
      if (nw && rev === since) return J({ ok: true, rev, same: 1, ws: 1, wa: WS_WAIT_MS });
      const b = await childBundle(DB, cid, tab, qt, Date.now(), rev);
      return J(ws && b && typeof b === 'object' ? Object.assign({}, b, { ws: 1, wa: WS_WAIT_MS }) : b);
    }
    if (p === '/c/screen' && m === 'GET') {
      if (url.searchParams.get('tab') === 'chat' && url.searchParams.get('fg') === '1') await markRd(DB, cid, 'c');
      const s = await screenOf(DB, cid, url.searchParams.get('tab'), url.searchParams.get('qt'), now);
      return s ? J({ ok: true, screen: s, linked: await linkedCount(DB, cid), rev: await revOf(DB, cid) }) : bad('\uc5c6\ub294 \ud654\uba74\uc774\uc5d0\uc694', 404);
    }
    if (p === '/c/act' && m === 'POST') {         // \ub20c\ub9bc \u00b7 \ubcf4\ub0b4\uae30\ub97c \ucc98\ub9ac\ud558\uace0 \uc0c8 \ud654\uba74\uacfc \uc0c1\ud0dc\ub97c \ub3cc\ub824\uc900\ub2e4
      const v = typeof body.v === 'string' ? body.v : '', arg = txt(body.arg), tab = body.tab, qt = body.qt;
      await prune(DB, cid, now);
      let notice = '', changed = true;
      if (v === 'chat.send' && arg) {
        const ra = Number.isFinite(body.ra) && body.ra >= 0 ? Math.min(body.ra, CHAT_KEEP) : -1;          // s588: \ub2e4\uc2dc \ubcf4\ub0b4\uae30(\ucc98\uc74c \ubcf4\ub0b8 \uc9c0 ra ms) \u2014 \ub2f5\ub9cc \ubabb \ubc1b\uace0 \uc774\ubbf8 \ub4e4\uc5b4\uc628 \uae00\uc774\uba74 \ub610 \ub123\uc9c0 \uc54a\ub294\ub2e4
        const had = ra < 0 ? null : await DB.prepare("SELECT id FROM chat WHERE cid=? AND f='c' AND x=? AND t>=? LIMIT 1").bind(cid, arg, now - ra - 5000).first();
        if (!had) await DB.prepare('INSERT INTO chat(cid,f,x,t) VALUES(?,?,?,?)').bind(cid, 'c', arg, now).run();
        await markRd(DB, cid, 'c');
        if (!had) later(notifyParents(env, DB, cid, (nm) => ({ k: 'chat', title: nm || '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: cut(arg, 80), tag: 'chat' })));
      } else if (v === 'quest.send' && arg) {        // \ubd80\ubaa8\ub2d8 \ubbf8\uc158 \ubcf4\ub0b4\uae30: \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 SEND_COST \uac00 \uc788\uc5b4\uc57c \ud55c\ub2e4(\uc544\uc9c1 \ub300\uae30 \uc911\uc778 \uac83\uc758 \ubaab\uc740 \ubbf8\ub9ac \ube7c \ub454\ub2e4)
        const have = await starsOf(DB, cid);
        const waiting = (await DB.prepare("SELECT COUNT(*) n FROM quests WHERE cid=? AND k='p' AND s=?").bind(cid, QS_WAIT).first())?.n || 0;
        if (have - waiting * SEND_COST < SEND_COST) { notice = '\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 \ubaa8\uc790\ub77c\uc694 (\ud55c \ubc88\uc5d0 ' + SEND_COST + ' \ud544\uc694)'; changed = false; }
        else {
          await DB.prepare('INSERT INTO quests(id,cid,k,x,s,t,pt,fl) VALUES(?,?,?,?,0,?,?,1)').bind(rid(), cid, 'p', arg, now, SEND_COST).run();
          later(notifyParents(env, DB, cid, (nm) => ({ k: 'quest', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ubd80\ubaa8\ub2d8 \ubbf8\uc158\uc744 \ubcf4\ub0c8\uc5b4\uc694. \uc2b9\ub099\ud574 \uc8fc\uc138\uc694: ' + cut(arg, 40), tag: 'quest' })));
        }
      } else if (v.startsWith('quest.accept:') || v.startsWith('quest.reject:')) {      // \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158(\ubd80\ubaa8\uac00 \uc900 \uac83): \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc2b9\ub099(\uc9c4\ud589) \ub610\ub294 \uac70\uc808
        const yes = v.startsWith('quest.accept:'), qid = v.slice(13);
        const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='c' AND s=?").bind(yes ? QS_ON : QS_NO, qid, cid, QS_WAIT).run();
        if (r && r.meta && r.meta.changes > 0) later(notifyParents(env, DB, cid, (nm) => ({ k: 'quest', title: '\uae38\ub3d9\ubb34', body: who(nm) + (yes ? ' \ubbf8\uc158\uc744 \uc2b9\ub099\ud588\uc5b4\uc694' : ' \ubbf8\uc158\uc744 \uac70\uc808\ud588\uc5b4\uc694'), tag: 'quest' })));
        else changed = false;
      } else if (v.startsWith('quest.fin:')) {      // \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud574\ub0c8\ub2e4\uace0 \uc644\ub8cc\ub97c \ub204\ub978\ub2e4 \u2014 \ubd80\ubaa8\uac00 \ud655\uc778\ud558\uba74 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 \uc62c\ub77c\uac04\ub2e4
        const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='c' AND s=?").bind(QS_REP, v.slice(10), cid, QS_ON).run();
        if (r && r.meta && r.meta.changes > 0) later(notifyParents(env, DB, cid, (nm) => ({ k: 'quest', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ubbf8\uc158\uc744 \uc644\ub8cc\ud588\ub300\uc694. \ud655\uc778\ud574 \uc8fc\uc138\uc694', tag: 'quest' })));
        else changed = false;
      } else if (v.startsWith('quest.confirm:') || v.startsWith('quest.pdone:')) {      // \ubd80\ubaa8\ub2d8 \ubbf8\uc158: \ubd80\ubaa8\ub2d8\uc774 \uc644\ub8cc\ud55c \uac83\uc744 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud558\uba74 \ub05d(\uc644\ub8cc)
        const qid = v.startsWith('quest.confirm:') ? v.slice(14) : v.slice(12);
        const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='p' AND s=?").bind(QS_DONE, qid, cid, QS_REP).run();
        if (r && r.meta && r.meta.changes > 0) later(notifyParents(env, DB, cid, (nm) => ({ k: 'quest', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ubd80\ubaa8\ub2d8 \ubbf8\uc158 \uc644\ub8cc\ub97c \ud655\uc778\ud588\uc5b4\uc694', tag: 'quest' })));
        else changed = false;
      } else if (v.startsWith('quest.done:')) {   // \uc61b \uac00\uc871\uad6c\uc131\uc6d0 \uc571: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud574\ub0c8\ub2e4\uace0 \uc54c\ub9b0\ub2e4 \u2014 \ubd80\ubaa8\uac00 \uae38\ub3d9\ubb34\uc5d0\uc11c \ud655\uc778\ud574\uc57c \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 \uc624\ub978\ub2e4
        const qd = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='c' AND s IN (0,1)").bind(QS_REP, v.slice(11), cid).run();
        if (qd && qd.meta && qd.meta.changes > 0) later(notifyParents(env, DB, cid, (nm) => ({ k: 'quest', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' \ubbf8\uc158\uc744 \ud574\ub0c8\ub300\uc694. \ud655\uc778\ud574 \uc8fc\uc138\uc694', tag: 'quest' })));
      } else if (v.startsWith('trip.')) {         // \uc7a5\uc18c \uc54c\ub9bc: \ud655\uc778(\uadf8\ub0e5 \ub054) \u00b7 \ucd9c\ubc1c \u00b7 \ub3c4\ucc29 \ud655\uc778(100m \uc548\uc5d0\uc11c \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 10)
        const kind = v.slice(5, v.indexOf(':')), id = v.slice(v.indexOf(':') + 1);
        const tr = await DB.prepare('SELECT t.st st, t.pl pl, p.name name, p.la la, p.lo lo FROM trips t JOIN places p ON p.id=t.pl WHERE t.id=? AND t.cid=?').bind(id, cid).first();
        if (!tr) changed = false;
        else if (kind === 'ok' && tr.st === 'due') await DB.prepare("UPDATE trips SET st='seen', tk=? WHERE id=? AND st='due'").bind(now, id).run();
        else if (kind === 'go' && (tr.st === 'due' || tr.st === 'seen')) { await DB.prepare("UPDATE trips SET st='go', td=? WHERE id=? AND st IN ('due','seen')").bind(now, id).run(); notice = tr.name + '\uc5d0 \ub3c4\ucc29\ud558\uba74 \ud3ec\uc778\ud2b8\uac00 \uc313\uc5ec\uc694'; const tid = id; later(ev(DB, cid, 'go', tr.name, now)); if (await once(DB, tid, 2)) { const tn = tr.name, kn = tn; later(notifyParents(env, DB, cid, (nm) => ({ k: 'go', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + kn + '\ub85c \ucd9c\ubc1c\ud588\uc5b4\uc694', tag: 'trip' + tid }))); } }
        else if (kind === 'arrive' && tr.st === 'go') {
          const loc = await DB.prepare('SELECT la,lo,t FROM loc WHERE cid=?').bind(cid).first();
          if (!loc || now - loc.t > LOC_FRESH) { notice = '\uc704\uce58\ub97c \ud655\uc778\ud558\ub294 \uc911\uc774\uc5d0\uc694. \uc7a0\uc2dc \ub4a4\uc5d0 \ub2e4\uc2dc \ub20c\ub7ec\uc694'; changed = false; }
          else if (hav(loc.la, loc.lo, tr.la, tr.lo) > ARR_M) { notice = '\uc544\uc9c1 ' + tr.name + '\uc5d0 \ub3c4\ucc29\ud558\uc9c0 \uc54a\uc558\uc5b4\uc694'; changed = false; }
          else {
            const r = await DB.prepare("UPDATE trips SET st='done', tc=?, ta=CASE WHEN ta=0 THEN ? ELSE ta END WHERE id=? AND st='go'").bind(now, now, id).run();
            if (r && r.meta && r.meta.changes > 0) { const paid3 = await arrivePay(DB, cid, tr.pl, now); notice = tr.name + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694!' + (paid3 ? ' \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + ARRIVE_PT + '\uc810\uc744 \ubc1b\uc558\uc5b4\uc694' : ''); const tn = tr.name, tid = id; later(ev(DB, cid, 'done', tn, now)); if (await once(DB, tid, 4)) later(notifyParents(env, DB, cid, (nm) => ({ k: 'done', title: '\uae38\ub3d9\ubb34', body: who(nm) + ' ' + tn + '\uc5d0 \ub3c4\ucc29\ud588\uc5b4\uc694' + (paid3 ? ' (\ud3ec\uc778\ud2b8 +' + ARRIVE_PT + ')' : ''), tag: 'trip' + tid }))); }
          }
        } else changed = false;
      } else changed = false;
      if (changed) await bump(DB, cid);
      return J(Object.assign({ notice }, await childBundle(DB, cid, tab, qt, now, await revOf(DB, cid))));
    }
    return bad('\uc5c6\ub294 \uae38\uc774\uc5d0\uc694', 404);
  }

  if (p.startsWith('/p/')) {
    if (p === '/p/join' && m === 'POST') {        // \ubd80\ubaa8 \uae38\ub3d9\ubb34 \uc571\uc774 QR/\ube44\ubc00\ud0a4\ub85c \uc5f0\uacb0 (\uba3c\uc800 /reg \ub85c role p \ub4f1\ub85d)
      const pid = await auth(req, DB, 'p');
      if (!pid) return bad('\uc778\uc99d\uc774 \ud544\uc694\ud574\uc694', 401);
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      const row = await DB.prepare('SELECT cid,exp FROM codes WHERE code=?').bind(code).first();
      if (!row || row.exp < now) return bad('\ud0a4\uac00 \ub9de\uc9c0 \uc54a\uac70\ub098 \uc2dc\uac04\uc774 \uc9c0\ub0ac\uc5b4\uc694', 404);
      if (!(await isLinked(DB, row.cid, pid)) && (await linkedCount(DB, row.cid)) >= MAX_PARENTS) return bad('\uc5f0\uacb0\ud560 \uc218 \uc788\ub294 \ubd80\ubaa8 \uc218\ub97c \ub118\uc5c8\uc5b4\uc694', 409);
      const nm = typeof body.nm === 'string' ? body.nm.replace(/\s+/g, '').slice(0, 8) : '';
      await DB.batch([DB.prepare('INSERT OR IGNORE INTO links(cid,pid,t,nm) VALUES(?,?,?,?)').bind(row.cid, pid, now, nm), DB.prepare('DELETE FROM codes WHERE code=?').bind(code)]);
      await mxAdd(DB, 'pair', now);
      if (nm) await DB.prepare('UPDATE links SET nm=? WHERE cid=? AND pid=?').bind(nm, row.cid, pid).run();
      await bump(DB, row.cid);                   // \uac00\uc871\uad6c\uc131\uc6d0 \uc571\uc774 \uace7\ubc14\ub85c '\uc5f0\uacb0\ub410\uc5b4\uc694' \ub97c \ubc1b\ub294\ub2e4
      later(notifyChild(env, DB, row.cid, { k: 'link', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: '\uac00\uc871\uacfc \uc5f0\uacb0\ub410\uc5b4\uc694', tag: 'link' }));
      locAskAt.set(row.cid, now);                                                       // \uc5f0\uacb0 \uc9c1\ud6c4\uc5d0\ub3c4 \uc704\uce58\ub97c \ud55c \ubc88 \ubc14\ub85c \ubc1b\uc544 \uc628\ub2e4(\ud5c8\ube0c\uac00 \ub610 \ubb3b\uc9c0 \uc54a\uac8c 3\ubd84 \ud45c\uc2dc)
      later(notifyChild(env, DB, row.cid, { k: 'locreq', tag: 'locreq' }));
      return J({ ok: true, cid: row.cid });
    }
    const pid = await auth(req, DB, 'p');
    if (!pid) return bad('\uc778\uc99d\uc774 \ud544\uc694\ud574\uc694', 401);
    if (p === '/p/ft' && m === 'POST') return J(await saveFt(DB, pid, body.tk, now, body.en));
    if (p === '/p/sub' && m === 'POST') {         // s431: \uc571\uc774 \uacb0\uc81c \ub4a4 \ubc1b\uc740 \uad6c\ub9e4 \ud1a0\ud070 \u2014 \uad6c\uae00\uc5d0 \uc9c1\uc811 \ubb3c\uc5b4 \ud655\uc778\ud55c\ub2e4(\uc571\uc774 \ubcf4\ub0b8 '\uc0c0\ub2e4'\ub294 \ub9d0\uc740 \ubbff\uc9c0 \uc54a\ub294\ub2e4)
      if (now - (subLast.get(pid) || 0) < SUB_GAP_MS) return bad('\uc7a0\uc2dc \ub4a4\uc5d0 \ub2e4\uc2dc \ud574 \uc8fc\uc138\uc694', 429);
      subLast.set(pid, now); if (subLast.size > 2000) subLast.clear();
      const v = await subVerify(env, DB, pid, body.tk, now).catch(() => null);
      if (v && v.exp > now) await mxAdd(DB, 'sub', now);
      return J({ ok: true, sub: v && v.exp > now ? 1 : 0, exp: v ? v.exp : 0 });
    }
    if (p === '/p/children' && m === 'GET') {
      const rows = (await DB.prepare('SELECT l.cid cid, l.nm nm, o.la la, o.lo lo, o.acc acc, o.t t, COALESCE(s.n,0) stars FROM links l LEFT JOIN loc o ON o.cid=l.cid LEFT JOIN stars s ON s.cid=l.cid WHERE l.pid=?').bind(pid).all()).results || [];
      if (!(await locOk(DB, pid, now))) rows.forEach((r) => { r.la = null; r.lo = null; r.acc = null; r.t = null; });          // \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778 \uc804\uc5d0\ub294 \uc704\uce58\ub97c \uc8fc\uc9c0 \uc54a\ub294\ub2e4
      return J({ ok: true, children: rows });
    }
    if (p === '/p/setrow' && m === 'GET') { const [nodes, start, wr] = await Promise.all([settingsRow(DB, pid, url.searchParams.get('kn') === '1'), startPref(DB, pid), wearFor(DB, pid, url.searchParams.get('cid') || '')]); return J({ ok: true, nodes, start, tab: KIDS_TAB, w: wr.w }); }          // s423: \uac19\uc774 \uafb8\ubbfc \ubaa8\uc2b5(w)\ub3c4 \u2014 \uc571\uc744 \ucf24 \ub54c\ub9c8\ub2e4 \ud558\ub358 \uc774 \ud55c \ubc88\uc758 \ud1b5\uc2e0\uc73c\ub85c \ubc1b\ub294\ub2e4     // \uc124\uc815 \ud0ed\uc5d0 \ub07c\uc6b8 \ud55c \uc904(\uc5f0\uacb0 \uc5c6\uc73c\uba74 null)
    if (p === '/p/wear' && m === 'GET') {         // s423: \uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uafb8\ubbfc \ubaa8\uc2b5(\uc5c6\uc73c\uba74 \ube48 \uae00) \u2014 \ubd80\ubaa8 \uc571\uc774 \ud648 \uc7a5\uba74\uc5d0 \uc785\ud78c\ub2e4
      const wr = await wearFor(DB, pid, url.searchParams.get('cid') || '');
      return J({ ok: true, cid: wr.cid, w: wr.w });
    }
    if (p === '/p/screen' && m === 'GET') {       // \ubd80\ubaa8 \ud654\uba74 \ubb36\uc74c: v = hub \u00b7 chat \u00b7 quest \u00b7 link
      const v = url.searchParams.get('v') || 'hub', cid0 = url.searchParams.get('cid') || '';
      if (v === 'link') return J({ ok: true, screen: await linkSheet(DB, pid, '') });
      const kids = await childrenOf(DB, pid);
      const cid = kids.some((k) => k.cid === cid0) ? cid0 : kids[0] ? kids[0].cid : '';
      if (!cid) return J({ ok: true, linked: 0, screen: await hubScreen(DB, pid, '', now) });
      if (v === 'cheer') return J({ ok: true, linked: kids.length, rev: await revOf(DB, cid), cid, screen: await cheerSheet(DB, pid, cid, '') });
      if (v === 'chat' || v === 'fam') await markRd(DB, cid, 'p', pid);                    // \ub300\ud654\ubc29\uc744 \uc5f4\uc5c8\ub2e4 = \uac00\uc871\uad6c\uc131\uc6d0 \uae00\uc744 \uc77d\uc5c8\ub2e4(\ud5c8\ube0c \ubbf8\ub9ac \ubc1b\uae30 v=hub \ub294 \uc77d\uc74c\uc774 \uc544\ub2c8\ub2e4)
      if (v === 'chat') return J({ ok: true, linked: kids.length, rev: await revOf(DB, cid), cid, screen: await chatSheet(DB, pid, cid, now) });
      if (v === 'fam') return J({ ok: true, linked: kids.length, rev: await revOf(DB, cid), cid, screen: await famScreen(DB, pid, cid, now) });
      if (v === 'quest') return J({ ok: true, linked: kids.length, rev: await revOf(DB, cid), cid, screen: await questSheet(DB, pid, cid, url.searchParams.get('qt')) });
      if (v === 'hub' && await locOk(DB, pid, now)) { await watchTouch(env, DB, pid, cid, now); await askLoc(env, DB, cid, now); await lbsLog(DB, cid, pid, 'v', now, 60000); }                // \ubcf4\ub294 \uc911 \ud45c\uc2dc(+ \uc0c8\ub85c \ubcf4\uae30 \uc2dc\uc791\ud558\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 watch \ud478\uc2dc) \u00b7 \uc704\uce58\uac00 \uc5c6\uac70\ub098 \uc624\ub798\ub410\uc73c\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud3f0\uc5d0 \ud55c \ubc88 \uc694\uccad
      return J({ ok: true, linked: kids.length, rev: await revOf(DB, cid), cid, screen: await hubScreen(DB, pid, cid, now), pop: v === 'hub' ? await popOf(DB, pid, cid, now) : null });
    }
    if (p === '/p/ws' && m === 'GET') {           // s426: \ucd08\uc778\uc885 \uc5f0\uacb0(\ubd80\ubaa8) \u2014 \uc774 \ubd80\ubaa8\uc5d0\uac8c \uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\ub9cc, \ucf1c\uc838 \uc788\uace0 \ub300\uc0c1\uc77c \ub54c\ub9cc. \uc544\ub2c8\uba74 404
      const cid0 = url.searchParams.get('cid') || '';
      const hub = (await childrenOf(DB, pid)).some((k) => k.cid === cid0) && wsOn(env, cid0) ? famHub(cid0) : null;
      if (!hub) return bad('\uc5c6\uc5b4\uc694', 404);
      return hub.fetch(new Request('https://hub/ws', req));
    }
    if (p === '/p/wait' && m === 'GET') {         // \ubc14\ub014 \ub54c\uae4c\uc9c0 \ubd99\ub4e4\uc5b4 \ub450\uc5c8\ub2e4\uac00 \uadf8 \ud654\uba74\uc744 \uc0c8\ub85c \uc900\ub2e4(\ubd80\ubaa8 \uc571\uc774 \ubcf4\ub294 \ud654\uba74\ub9c8\ub2e4 \uac74\ub2e4)
      const v = url.searchParams.get('v') || 'hub', cid0 = url.searchParams.get('cid') || '', since = +url.searchParams.get('since') || 0;
      const kids0 = await childrenOf(DB, pid);
      const cid = kids0.some((k) => k.cid === cid0) ? cid0 : kids0[0] ? kids0[0].cid : '';
      if (!cid) return J({ ok: true, linked: 0, rev: 0 });
      if (v === 'hub' || v === 'chat' || v === 'fam') await markRd(DB, cid, 'p', pid);         // \ubd80\ubaa8 \uc571\uc774 \uac00\uc871 \ud654\uba74\uc744 \ubcf4\ub294 \ub3d9\uc548\uc5d0\ub9cc \uae34 \ub300\uae30\ub97c \uac74\ub2e4 \u2014 \uadf8\ub3d9\uc548\uc740 \uac00\uc871\uad6c\uc131\uc6d0 \uae00\uc744 \uc77d\ub294 \uc911
      if (v === 'hub' && await locOk(DB, pid, now)) { await watchTouch(env, DB, pid, cid, now); await lbsLog(DB, cid, pid, 'v', now, 60000); }                          // \uc2e4\uc2dc\uac04 \ubcf4\uae30(s393): \ub300\uae30\uac00 \uc774\uc5b4\uc838 \uc788\ub294 \ub3d9\uc548 '\ubcf4\ub294 \uc911'
      const ws = wsOn(env, cid), nw = ws && url.searchParams.get('nw') === '1';      // s426: nw=1 \u2014 \ucd08\uc778\uc885\uc774 \uc774\uc5b4\uc838 \uc788\ub2e4. \ubd99\ub4e4\uc9c0 \uc54a\uace0 \uc9c0\uae08 \uac12\uc73c\ub85c \ubc14\ub85c \ub2f5\ud55c\ub2e4(\ubcf4\ub294 \uc911 \ud45c\uc2dc \u00b7 \uc77d\uc74c\uc740 \uc704\uc5d0\uc11c \uadf8\ub300\ub85c \ucc98\ub9ac)
      const rev = nw ? await revOf(DB, cid) : await waitRev(DB, cid, since, now);
      if (nw && rev === since) return J({ ok: true, rev, cid, same: 1, ws: 1, wa: v === 'hub' ? WS_HUB_WAIT_MS : WS_WAIT_MS });
      const t2 = Date.now(), kids = await childrenOf(DB, pid);
      if (!kids.some((k) => k.cid === cid)) return J({ ok: true, linked: kids.length, rev, gone: true });
      const screen = v === 'cheer' ? await cheerSheet(DB, pid, cid, '') : v === 'chat' ? await chatSheet(DB, pid, cid, t2) : v === 'fam' ? await famScreen(DB, pid, cid, t2) : v === 'quest' ? await questSheet(DB, pid, cid, url.searchParams.get('qt')) : await hubScreen(DB, pid, cid, t2);
      return J(Object.assign({ ok: true, linked: kids.length, rev, cid, screen, pop: v === 'hub' ? await popOf(DB, pid, cid, t2) : null }, ws ? { ws: 1, wa: v === 'hub' ? WS_HUB_WAIT_MS : WS_WAIT_MS } : {}));
    }
    if (p === '/p/act' && m === 'POST') {         // \ubd80\ubaa8\uac00 \ub204\ub978 \uac83 \u00b7 \ubcf4\ub0b8 \uac83. \ud654\uba74\uc740 \uc5d4\uc9c4\uc774 \ub2e4\uc2dc \uc9dc\uc11c \ub3cc\ub824\uc900\ub2e4
      const v = typeof body.v === 'string' ? body.v : '', id = typeof body.id === 'string' ? body.id : '', t = typeof body.t === 'string' ? body.t : '';
      const f = body.f && typeof body.f === 'object' ? body.f : {};
      const kids = await childrenOf(DB, pid);
      const cid1 = typeof body.cid === 'string' ? body.cid : '';
      const cid = kids.some((k) => k.cid === (id || cid1)) && v.startsWith('kl.') ? id : kids.some((k) => k.cid === cid1) ? cid1 : kids[0] ? kids[0].cid : '';
      const R = (o) => J(Object.assign({ ok: true }, o));
      // \ubc95\uc815\ub300\ub9ac\uc778 \ud655\uc778(s394): \ud558\uae30 \uc804\uc5d0\ub294 \uc704\uce58\uc640 \uad00\ub828\ub41c \ub3d9\uc791\uc744 \ubc1b\uc9c0 \uc54a\ub294\ub2e4
      if (v === 'kg.ok') {
        if (!cid) return R({ close: true });
        await DB.prepare('INSERT INTO gd(pid,v,t) VALUES(?,?,?) ON CONFLICT(pid) DO UPDATE SET v=excluded.v,t=excluded.t').bind(pid, GD_VER, now).run();
        await mxAdd(DB, 'guardian_p', now);
        await bump(DB, cid);
        return R({ screen: await hubScreen(DB, pid, cid, now), cid, hub: 1 });
      }
      if (/^k(r|pg|p|pl|ps|d|x)\./.test(v) && !(await gdOk(DB, pid))) return R({ close: true, hub: 1 });
      if (/^k(r|pg|p|pl|ps|d)\./.test(v) && !(await subOk(DB, pid, now))) return R({ close: true, hub: 1 });          // s431: \uad6c\ub3c5\uc774 \ud544\uc694\ud55c \ub54c \uc9c0\ub09c \uae38 \u00b7 \uc7a5\uc18c \uac19\uc740 \uc704\uce58 \ub3d9\uc791\ub3c4 \ubc1b\uc9c0 \uc54a\ub294\ub2e4(\uae34\uae09 \ud638\ucd9c \ud655\uc778 kx.* \ub294 \ub298 \ubc1b\ub294\ub2e4)
      if (v === 'kx.open' || v.startsWith('kx.o.')) {                          // s415: \ud5c8\ube0c\uc758 \ud638\ucd9c \uc904(\ub610\ub294 \uc9c0\ub3c4\uc758 \ud638\ucd9c \ub9c8\ucee4 kx.o.<\ud638\ucd9c>)\uc744 \ub20c\ub800\ub2e4 \u2014 \uadf8 \ud638\ucd9c\uc758 \ud31d\uc5c5(\uc571\uc774 \uadf8\ub9bc)
        const pop = await popOf(DB, pid, cid, now, v.startsWith('kx.o.') ? v.slice(5) : '');
        return R(pop ? { pop, cid } : { hub: 1 });
      }
      if (v === 'kx.ack' || v === 'kx.done') {          // \ubd80\ubaa8\uac00 \uae34\uae09 \ud638\ucd9c \u00b7 \ub370\ub9ac\ub7ec \uc640\uc918 \ub97c \ud655\uc778\ud588\ub2e4 / \ub05d\ub0ac\ub2e4 \u2014 s415: \uc571\uc740 \ub204\ub974\uc790\ub9c8\uc790 \ud31d\uc5c5\uc744 \ub2eb\ub294\ub2e4. \uc5ec\uae30\uc11c\ub294 \ucd5c\uc18c\ud55c\ub9cc \ud558\uace0 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \ubc14\ub85c \uc54c\ub9b0\ub2e4(\ud654\uba74\uc740 \uc571\uc774 \ub530\ub85c \ubc1b\ub294\ub2e4)
        if (!cid || !t) return R({ hub: 1 });
        const ack = v === 'kx.ack';
        const [r, c] = await Promise.all([
          DB.prepare('UPDATE calls SET st=?,at=? WHERE id=? AND cid=? AND st=?').bind(ack ? 1 : 3, now, String(t), cid, ack ? 0 : 1).run(),
          DB.prepare('SELECT k FROM calls WHERE id=?').bind(String(t)).first(),
        ]);
        if (r && r.meta && r.meta.changes > 0) {
          if (c) later(notifyChild(env, DB, cid, ack ? { k: 'callack', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: callAck(c.k), tag: 'callack' } : { k: 'calldone', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: callDone(c.k), tag: 'calldone' }));
          if (ack && c && c.k === 'sos') later((async () => {          // s589: \uae34\uae09 \ud638\ucd9c\uc740 \ud655\uc778\ud560 \ub54c\uae4c\uc9c0 \uc6b8\ub9b0\ub2e4 \u2014 \ud55c \ubd84\uc774 \ud655\uc778\ud558\uba74 \ub2e4\ub978 \uac00\uc871 \ud3f0\ub3c4 \uba48\ucd98\ub2e4
            const os = (await DB.prepare("SELECT d.id id,d.ft ft,l.nm nm FROM links l JOIN devices d ON d.id=l.pid WHERE l.cid=? AND l.pid<>? AND d.ft<>''").bind(cid, pid).all()).results || [];
            await pushRows(env, DB, os.map((o) => ({ id: o.id, ft: o.ft, data: { k: 'callx', cid, title: '\uae34\uae09 \ud638\ucd9c', body: (o.nm || '\uac00\uc871\uad6c\uc131\uc6d0') + '\uc758 \uae34\uae09 \ud638\ucd9c\uc744 \ub2e4\ub978 \uac00\uc871\uc774 \ud655\uc778\ud588\uc5b4\uc694', tag: 'sos' } })));
          })());
          await bump(DB, cid);
        }
        return R({ hub: 1, cid });
      }
      // \uc5f0\uacb0 \uad00\ub9ac
      if (v === 'kl.open') return R({ screen: await linkSheet(DB, pid, '') });
      if (v === 'kl.close') return R({ close: true });
      if (v === 'kl.start') {                      // \uc124\uc815 \ud1a0\uae00: \uac00\uc871 \ud654\uba74\uc73c\ub85c \uc2dc\uc791
        if (!kids.length) return R({ start: 0 });
        await DB.prepare('UPDATE devices SET kh=? WHERE id=?').bind(t === '1' ? 1 : 0, pid).run();
        return R({ start: t === '1' ? 1 : 0 });
      }
      if (v === 'kl.join') {
        let code = String(t || f.klc || '').trim().toUpperCase();
        { const raw = code.replace(/[^A-Z0-9]/g, ''); if (raw.length === 10) code = raw.slice(0, 5) + '-' + raw.slice(5); }          // \ud558\uc774\ud508 \uc5c6\uc774 10\uc790\ub9ac\ub85c \uc640\ub3c4 XXXXX-XXXXX \ub85c \ub9de\ucd98\ub2e4
        if (!code) return R({ screen: await linkSheet(DB, pid, '\uc2dc\ud06c\ub9bf \ud0a4\ub97c \uc785\ub825\ud574 \uc8fc\uc138\uc694') });
        const row = await DB.prepare('SELECT cid,exp FROM codes WHERE code=?').bind(code).first();
        if (!row || row.exp < now) return R({ screen: await linkSheet(DB, pid, '\ud0a4\uac00 \ub9de\uc9c0 \uc54a\uac70\ub098 \uc2dc\uac04\uc774 \uc9c0\ub0ac\uc5b4\uc694') });
        if (!(await isLinked(DB, row.cid, pid)) && (await linkedCount(DB, row.cid)) >= MAX_PARENTS) return R({ screen: await linkSheet(DB, pid, '\uc5f0\uacb0\ud560 \uc218 \uc788\ub294 \ubd80\ubaa8 \uc218\ub97c \ub118\uc5c8\uc5b4\uc694') });
        const nm = String(f.kln || '').replace(/\s+/g, '').slice(0, 8);
        await DB.batch([DB.prepare('INSERT OR IGNORE INTO links(cid,pid,t,nm) VALUES(?,?,?,?)').bind(row.cid, pid, now, nm), DB.prepare('DELETE FROM codes WHERE code=?').bind(code)]);
      await mxAdd(DB, 'pair', now);
        if (nm) await DB.prepare('UPDATE links SET nm=? WHERE cid=? AND pid=?').bind(nm, row.cid, pid).run();
        const pn0 = String(f.kpn || '').replace(/\s+/g, ' ').trim().slice(0, 8);
        if (pn0) await DB.prepare('UPDATE links SET pnm=? WHERE pid=?').bind(pn0, pid).run();
        else { const old = await pnOf(DB, pid); if (old) await DB.prepare('UPDATE links SET pnm=? WHERE cid=? AND pid=?').bind(old, row.cid, pid).run(); }
        await bump(DB, row.cid);
        later(notifyChild(env, DB, row.cid, { k: 'link', title: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac', body: '\uac00\uc871\uacfc \uc5f0\uacb0\ub410\uc5b4\uc694', tag: 'link' }));
        locAskAt.set(row.cid, now);                                                     // s542: \uc571 \uc548 \uc5f0\uacb0\ub3c4 /p/join \ucc98\ub7fc \uc704\uce58\ub97c \ud55c \ubc88 \ubc14\ub85c \ubc1b\uc544 \uc628\ub2e4
        later(notifyChild(env, DB, row.cid, { k: 'locreq', tag: 'locreq' }));
        return R({ screen: await linkSheet(DB, pid, '\uc5f0\uacb0\ub410\uc5b4\uc694'), linked: 1, notice: '\uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac\uc640 \uc5f0\ub3d9\ub418\uc5c8\uc2b5\ub2c8\ub2e4' });
      }
      if (v === 'kl.pname') {                      // \ubd80\ubaa8\uac00 \uc790\uae30 \uc774\ub984\uc744 \uc815\ud55c\ub2e4(\uc5f0\uacb0\ub41c \ubaa8\ub4e0 \uac00\uc871\uad6c\uc131\uc6d0\uc5d0\uac8c \uac19\uc740 \uc774\ub984)
        const pn = String(f.kpn || '').replace(/\s+/g, ' ').trim().slice(0, 8);
        await DB.prepare('UPDATE links SET pnm=? WHERE pid=?').bind(pn, pid).run();
        for (const k of kids) await bump(DB, k.cid);
        return R({ screen: await linkSheet(DB, pid, pn ? '\uc774\ub984\uc744 \uc800\uc7a5\ud588\uc5b4\uc694' : '\uc774\ub984\uc744 \uc9c0\uc6e0\uc5b4\uc694'), notice: '\uc800\uc7a5\ud588\uc5b4\uc694' });
      }
      if (v === 'kl.name' && kids.some((k) => k.cid === id)) {
        const nm = String(f['kn_' + id.slice(0, 12)] || '').replace(/\s+/g, '').slice(0, 8);
        await DB.prepare('UPDATE links SET nm=? WHERE cid=? AND pid=?').bind(nm, id, pid).run();
        await bump(DB, id);
        return R({ screen: await linkSheet(DB, pid, '\uc774\ub984\uc744 \uc800\uc7a5\ud588\uc5b4\uc694'), notice: '\uc800\uc7a5\ud588\uc5b4\uc694' });
      }
      if (v === 'kl.unlink' && kids.some((k) => k.cid === id)) {
        await DB.prepare('DELETE FROM links WHERE cid=? AND pid=?').bind(id, pid).run();
        if ((await linkedCount(DB, id)) === 0) await wipeChild(DB, id);          // s542: \ub9c8\uc9c0\ub9c9 \ubd80\ubaa8\uac00 \ub04a\uc73c\uba74 \ub300\ud654 \u00b7 \ubbf8\uc158\uae4c\uc9c0 \ubaa8\ub450
        await bump(DB, id);
        const left = await childrenOf(DB, pid);
        return R({ screen: await linkSheet(DB, pid, '\uc5f0\uacb0\uc744 \ub04a\uc5c8\uc5b4\uc694'), linked: left.length, notice: '\uc5f0\uacb0\uc744 \ub04a\uc5c8\uc5b4\uc694' });
      }
      if (!cid) return bad('\uc5f0\uacb0\ub41c \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc5c6\uc5b4\uc694', 403);
      // \uac00\uc871 \ub300\ud654
      if (v === 'kn.open') return R({ screen: await kidMenuSheet(DB, pid) });                  // \uc124\uc815 > \uae38\ub3d9\ubb34 \ud328\ubc00\ub9ac \ud31d\uc5c5
      if (v === 'km.open') return R({ screen: await kidMarkerSheet(DB, pid) });                // \ub9c8\ucee4 \ubcc0\uacbd \ud31d\uc5c5 (\uc0ac\uc9c4 \uace0\ub974\uae30 \u00b7 \uae30\ubcf8\uc73c\ub85c\ub294 \uc571\uc774 \uc774 \ud3f0 \uc548\uc5d0\uc11c \ucc98\ub9ac)
      if (v === 'kh.cheer') return R({ screen: await cheerSheet(DB, pid, kids.some((k) => k.cid === id) ? id : cid, ''), cid: kids.some((k) => k.cid === id) ? id : cid, sheet: 'cheer' });
      if (v === 'kh.ca' || v === 'kh.cd') {
        const c2 = kids.some((k) => k.cid === id) ? id : cid;
        if (!c2) return R({ close: true });
        let note = '';
        if (v === 'kh.ca') {
          const x = (typeof f.kch === 'string' ? f.kch : '').replace(/\s+/g, ' ').trim().slice(0, CHEER_LEN);
          const n = (await DB.prepare('SELECT COUNT(*) n FROM cheers WHERE cid=?').bind(c2).first())?.n || 0;
          if (!x) note = '\ubb38\uad6c\ub97c \uc801\uc5b4 \uc8fc\uc138\uc694';
          else if (n >= MAX_CHEER) note = '\uc751\uc6d0\ubb38\uad6c\ub294 \ucd5c\ub300 ' + MAX_CHEER + '\uac1c\uae4c\uc9c0\uc608\uc694';
          else { await DB.prepare('INSERT INTO cheers(cid,x,t) VALUES(?,?,?)').bind(c2, x, now).run(); await bump(DB, c2); }
        } else { await DB.prepare('DELETE FROM cheers WHERE id=? AND cid=?').bind(Math.round(Number(t)) || 0, c2).run(); await bump(DB, c2); }
        return R({ screen: await cheerSheet(DB, pid, c2, note), cid: c2, sheet: 'cheer', clear: 'kch' });
      }
      if (v === 'kc.open') { await markRd(DB, cid, 'p', pid); return R({ screen: await chatSheet(DB, pid, cid, now), cid, sheet: 'chat' }); }
      if (v === 'kd.open') return R({ screen: await evSheet(DB, pid, cid, now), cid, sheet: 'ev' });
      if (v === 'kps.open') return R({ screen: await placesSheet(DB, cid), cid, sheet: 'ev' });
      // \uc7a5\uc18c \ub4f1\ub85d(s392)
      if (v === 'kpg.open') {
        const [cn0, l0] = await Promise.all([DB.prepare('SELECT COUNT(*) n FROM places WHERE cid=?').bind(cid).first(), DB.prepare('SELECT la,lo FROM loc WHERE cid=?').bind(cid).first()]);      // s419: \ub450 \uc870\ud68c\ub97c \ud568\uaed8
        if (((cn0) || { n: 0 }).n >= MAX_PLACES) return R({ close: true, notice: '\uc7a5\uc18c\ub294 ' + MAX_PLACES + '\uacf3\uae4c\uc9c0 \ub4f1\ub85d\ud560 \uc218 \uc788\uc5b4\uc694' });
        const la0 = l0 ? l0.la : 37.5665, lo0 = l0 ? l0.lo : 126.978;
        await saveDraft(DB, pid, cid, la0, lo0, '', '', now);
        return R({ screen: regSheet({ la: la0, lo: lo0, name: '', q: '' }, null, l0 ? '' : '\uac00\uc871\uad6c\uc131\uc6d0 \uc704\uce58\ub97c \uc544\uc9c1 \ubab0\ub77c\uc694. \uc8fc\uc18c\ub97c \ucc3e\uc544 \uc8fc\uc138\uc694'), cid, sheet: 'ev' });
      }
      if (v.startsWith('kpg.')) {
        // s419: \ucd08\uc548\uc774 \uc5c6\uc5b4\ub3c4(\uc5f4\uae30 \ub2f5\uc774 \ub2a6\uc5b4 \uc544\uc9c1 \ubabb \ub9cc\ub4e4\uc5c8\uc5b4\ub3c4) \ud31d\uc5c5\uc744 \ub2eb\uc9c0 \uc54a\uace0 \uadf8 \uc790\ub9ac\uc5d0\uc11c \ub9cc\ub4e0\ub2e4
        if (v === 'kpg.cancel') { await DB.prepare('DELETE FROM drafts WHERE pid=?').bind(pid).run(); return R({ close: true }); }
        let d = await readDraft(DB, pid);
        if (!d) {
          const l1 = await DB.prepare('SELECT la,lo FROM loc WHERE cid=?').bind(cid).first();
          d = { la: l1 ? l1.la : 37.5665, lo: l1 ? l1.lo : 126.978, name: '', q: '' };
          await saveDraft(DB, pid, cid, d.la, d.lo, '', '', now);
        }
        const name = typeof f.kpn === 'string' ? f.kpn.replace(/\s+/g, ' ').trim().slice(0, 20) : d.name;
        const xy = /^(-?\d{1,3}(?:\.\d+)?)\|(-?\d{1,3}(?:\.\d+)?)\|/.exec(String(t || ''));       // \uc571\uc774 \uacb0\uacfc\uc5d0\uc11c \uace0\ub978 \uacf3\uc744 \uc9c1\uc811 \uc54c\ub824 \uc900\ub2e4(\ub2e4\uc2dc \ucc3e\uc9c0 \uc54a\ub294\ub2e4)
        if (v === 'kpg.map' && !xy) return R({});                      // \uc88c\ud45c \uc5c6\uc774 \uc628 \uc9c0\ub3c4 \ub20c\ub9bc(\uc61b \uc571)\uc740 \ubb34\uc2dc \u2014 \ud31d\uc5c5\uc744 \ub2eb\uc9c0 \uc54a\ub294\ub2e4
        if (xy && (v === 'kpg.pick' || v === 'kpg.sv' || v === 'kpg.map')) {
          const la9 = +xy[1], lo9 = +xy[2];
          if (!(Math.abs(la9) <= 85 && Math.abs(lo9) <= 180)) return R({});
          const q9 = typeof f.kpa === 'string' ? f.kpa.replace(/\s+/g, ' ').trim().slice(0, 60) : (d.q || '');
          await saveDraft(DB, pid, cid, la9, lo9, name || String(t).split('|').slice(2).join(' ').slice(0, 20), q9, now);
          return R({});                                   // \ud654\uba74\uc740 \uc571\uc774 \uc774\ubbf8 \uace0\ucce4\ub2e4 \u2014 \uc800\uc7a5\ub9cc \ud558\uace0 \ub2f5\uc740 \ube44\uc6cc \ub454\ub2e4
        }
        if (v === 'kpg.find') {
          const q = typeof f.kpa === 'string' ? f.kpa.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
          if (!q) { await saveDraft(DB, pid, cid, d.la, d.lo, name, '', now); return R({ screen: regSheet({ la: d.la, lo: d.lo, name, q: '' }, null, '\ucc3e\uc744 \uc8fc\uc18c\ub098 \uc7a5\uc18c\ub97c \uc801\uc5b4 \uc8fc\uc138\uc694'), cid, sheet: 'ev' }); }
          const res = await geoFind(q, [d.la, d.lo], env);
          if (!res.length) { await saveDraft(DB, pid, cid, d.la, d.lo, name, q, now); return R({ screen: regSheet({ la: d.la, lo: d.lo, name, q }, null, (res.err ? '\uac80\uc0c9 \uc11c\ubc84\uac00 \uc751\ub2f5\ud558\uc9c0 \uc54a\uc544\uc694 (' + res.err + '). \uc7a0\uc2dc \ub4a4 \ub2e4\uc2dc \ub20c\ub7ec \ubcf4\uc138\uc694' : '\ucc3e\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\ub978 \ub9d0\ub85c \uc801\uc5b4 \ubcf4\uc138\uc694 (\uc608: \uc2dc\u00b7\uad6c\u00b7\ub3d9 + \uac74\ubb3c \uc774\ub984)')), cid, sheet: 'ev' }); }
          const nm2 = name || (res.length === 1 ? res[0].n.slice(0, 20) : '');
          await saveDraft(DB, pid, cid, res[0].la, res[0].lo, nm2, q, now);
          return R({ screen: regSheet({ la: res[0].la, lo: res[0].lo, name: nm2, q }, res, res.length > 1 ? '\uc5ec\ub7ec \uacf3\uc774 \ub098\uc654\uc5b4\uc694. \uc544\ub798\uc5d0\uc11c \uace0\ub974\uc138\uc694' : ''), cid, sheet: 'ev' });
        }
        if (v === 'kpg.pick') {
          const res = d.q ? await geoFind(d.q, [d.la, d.lo], env) : [], i = Math.round(Number(t)), r = res[i];
          if (!r) return R({ screen: regSheet(d, null, '\ub2e4\uc2dc \ucc3e\uc544 \uc8fc\uc138\uc694'), cid, sheet: 'ev' });
          await saveDraft(DB, pid, cid, r.la, r.lo, name || r.n.slice(0, 20), d.q, now);
          return R({ screen: regSheet(await readDraft(DB, pid), res, ''), cid, sheet: 'ev' });
        }
        if (v === 'kpg.add') {
          if (!name) { await saveDraft(DB, pid, cid, d.la, d.lo, '', d.q || '', now); return R({ screen: regSheet(Object.assign({}, d, { name: '' }), null, '\uc7a5\uc18c \uc774\ub984\uc744 \uc801\uc5b4 \uc8fc\uc138\uc694'), cid, sheet: 'ev' }); }
          if (((await DB.prepare('SELECT COUNT(*) n FROM places WHERE cid=?').bind(cid).first()) || { n: 0 }).n >= MAX_PLACES) return R({ close: true, notice: '\uc7a5\uc18c\ub294 ' + MAX_PLACES + '\uacf3\uae4c\uc9c0 \ub4f1\ub85d\ud560 \uc218 \uc788\uc5b4\uc694' });
          const xa = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(String(t || '')), la8 = xa && Math.abs(+xa[1]) <= 85 && Math.abs(+xa[2]) <= 180 ? +xa[1] : d.la, lo8 = xa && Math.abs(+xa[1]) <= 85 && Math.abs(+xa[2]) <= 180 ? +xa[2] : d.lo;      // \uc571\uc774 \ud31d\uc5c5\uc5d0 \ubcf4\uc774\ub294 \uc9c0\ub3c4 \uc88c\ud45c\ub97c \uac19\uc774 \ubcf4\ub0b8\ub2e4(\ucd08\uc548 \uc800\uc7a5\uc774 \ub2a6\uc5b4\ub3c4 \uc5b4\uae0b\ub098\uc9c0 \uc54a\uac8c)
          await DB.batch([DB.prepare('INSERT INTO places(id,cid,name,la,lo,hh,mm,days,t) VALUES(?,?,?,?,?,0,0,0,?)').bind(rid(), cid, name, la8, lo8, now), DB.prepare('DELETE FROM drafts WHERE pid=?').bind(pid)]);
          plCache.delete(cid);
          await bump(DB, cid);
          return R({ close: true, hub: 1, notice: name + ' \ub4f1\ub85d\ud588\uc5b4\uc694 \u00b7 \ub3c4\ucc29\ud558\uac70\ub098 \ubc97\uc5b4\ub098\uba74 \uc54c\ub824 \ub4dc\ub824\uc694' });
        }
        return R({ close: true });
      }
      if (v === 'kr.open') return R({ screen: await rtSheet(DB, pid, cid, now, ''), cid, sheet: 'ev' });
      if (v === 'kr.live') { await DB.prepare('UPDATE devices SET rv=0,rvt=0 WHERE id=?').bind(pid).run(); return R({ screen: await hubScreen(DB, pid, cid, now), cid }); }
      if (/^kr\.d20\d{6}$/.test(v)) {                 // s589: \ud558\ub8e8 \ub3d9\uc548 \ub2e4\ub2cc \uae38 \ubaa8\ub450
        const ds = +v.slice(4);
        if (!(await rtDay(DB, cid, ds))) return R({ screen: await rtSheet(DB, pid, cid, now, '\uadf8\ub0a0\uc758 \uacbd\ub85c\ub294 \uc774\ubbf8 \uc9c0\uc6cc\uc84c\uc5b4\uc694'), cid, sheet: 'ev' });
        await DB.prepare('UPDATE devices SET rv=?,rvt=? WHERE id=?').bind(-ds, now, pid).run();
        return R({ screen: await hubScreen(DB, pid, cid, now), cid, close: true });
      }
      if (/^kr\.\d{1,12}$/.test(v)) {                  // \uc9c0\ub09c \uacbd\ub85c \ud558\ub098\ub97c \uace8\ub790\ub2e4 \u2192 \uc9c0\ub3c4\uc5d0 \uadf8\ub9b0\ub2e4(10\ubd84 \ub3d9\uc548 \u00b7 \ud31d\uc5c5\uc740 \ub2eb\ub294\ub2e4)
        const rid_ = +v.slice(3), ok = await DB.prepare('SELECT 1 a FROM routes WHERE id=? AND cid=?').bind(rid_, cid).first();
        if (!ok) return R({ screen: await rtSheet(DB, pid, cid, now, '\uc774\ubbf8 \uc9c0\uc6cc\uc9c4 \uacbd\ub85c\uc608\uc694'), cid, sheet: 'ev' });
        await DB.prepare('UPDATE devices SET rv=?,rvt=? WHERE id=?').bind(rid_, now, pid).run();
        return R({ screen: await hubScreen(DB, pid, cid, now), cid, close: true });
      }
      if (v === 'kh.say') {                         // \uae38\ub3d9\ubb34 \ud655\uc778 \ud654\uba74 \uc544\ub798 \uc785\ub825\uc904\uc5d0\uc11c \ubcf4\ub0b8 \uae00
        const x = txt(f.khc);
        if (x) { await prune(DB, cid, now); const pn_ = await pnOf(DB, pid); await DB.prepare('INSERT INTO chat(cid,f,x,t,pn) VALUES(?,?,?,?,?)').bind(cid, 'p', x, now, pn_).run(); await bump(DB, cid); await markRd(DB, cid, 'p', pid); later(notifyChild(env, DB, cid, { k: 'chat', title: pn_ || '\ubd80\ubaa8\ub2d8', body: cut(x, 80), tag: 'chat' })); }
        return R({ cid, clear: 'khc', light: 1 });                  // \uac00\ubccd\uac8c: \uc0c8 \ud654\uba74\uc740 \uc571\uc774 \ubc29\uae08 \uadf8\ub9b0 \uae00(\ub099\uad00\uc801 \ud45c\uc2dc)\uacfc \uae34 \ub300\uae30(\ubc14\ub01c 0.6\ucd08 \uc548)\uac00 \uc774\uc5b4 \ubc1b\ub294\ub2e4
      }
      if (v === 'kf.send') {                        // \ucee4\ubba4\ub2c8\ud2f0 \uac00\uc871\ub300\ud654 \ubcf8\ubb38\uc5d0\uc11c \ubcf4\ub0b8 \uae00
        const x = txt(f.kct);
        if (x) { await prune(DB, cid, now); const pn_ = await pnOf(DB, pid); await DB.prepare('INSERT INTO chat(cid,f,x,t,pn) VALUES(?,?,?,?,?)').bind(cid, 'p', x, now, pn_).run(); await bump(DB, cid); await markRd(DB, cid, 'p', pid); later(notifyChild(env, DB, cid, { k: 'chat', title: pn_ || '\ubd80\ubaa8\ub2d8', body: cut(x, 80), tag: 'chat' })); }
        return R({ screen: await famScreen(DB, pid, cid, now), cid, clear: 'kct' });
      }
      if (v === 'kc.send') {
        const x = txt(f.kct);
        if (x) { await prune(DB, cid, now); const pn_ = await pnOf(DB, pid); await DB.prepare('INSERT INTO chat(cid,f,x,t,pn) VALUES(?,?,?,?,?)').bind(cid, 'p', x, now, pn_).run(); await bump(DB, cid); await markRd(DB, cid, 'p', pid); later(notifyChild(env, DB, cid, { k: 'chat', title: pn_ || '\ubd80\ubaa8\ub2d8', body: cut(x, 80), tag: 'chat' })); }
        return R({ screen: await chatSheet(DB, pid, cid, now), cid, clear: 'kct' });
      }
      // \ud018\uc2a4\ud2b8
      if (v === 'kq.open') return R({ screen: await questSheet(DB, pid, cid, t), cid, sheet: 'quest', qt: t === 'p' ? 'p' : 'c' });
      if (v === 'kq.pt') return R({ screen: await questSheet(DB, pid, cid, 'c'), cid });      // \uc61b \uc571 \ud638\ud658(\uc0c8 \uc571\uc740 \uc810\uc218 \uace0\ub974\uae30\ub97c \uae30\uae30\uc5d0\uc11c \ubc14\ub85c \ucc98\ub9ac\ud55c\ub2e4)
      if (v === 'kq.tab') return R({ screen: await questSheet(DB, pid, cid, t), cid, qt: t === 'p' ? 'p' : 'c' });
      if (v === 'kq.send') {
        const x = txt(f.kqx);
        if (!x) return R({ screen: await questSheet(DB, pid, cid, 'c'), cid, notice: '\ubbf8\uc158 \ub0b4\uc6a9\uc744 \uc801\uc5b4 \uc8fc\uc138\uc694' });
        await prune(DB, cid, now);
        await DB.prepare('INSERT INTO quests(id,cid,k,x,s,t,pt,fl) VALUES(?,?,?,?,0,?,?,1)').bind(rid(), cid, 'c', x, now, pts(t)).run();
        await bump(DB, cid);
        later(notifyChild(env, DB, cid, { k: 'quest', title: '\uc0c8 \ud018\uc2a4\ud2b8', body: cut(x, 80) + ' \u00b7 \uc2b9\ub099\ud574 \uc8fc\uc138\uc694', tag: 'quest' }));
        return R({ screen: await questSheet(DB, pid, cid, 'c'), cid, clear: 'kqx', notice: '\ubbf8\uc158\uc744 \ubcf4\ub0c8\uc5b4\uc694' });
      }
      if (v === 'kq.ok') {                          // \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158: \uac00\uc871\uad6c\uc131\uc6d0\uc774 \uc644\ub8cc\ud588\ub2e4\uace0 \ud55c \uac83\uc744 \ubd80\ubaa8\uac00 \ud655\uc778 \u2192 \uc885\ub8cc + \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 \uc9c0\uae09
        const q = await DB.prepare("SELECT pt FROM quests WHERE id=? AND cid=? AND k='c' AND s=?").bind(id, cid, QS_REP).first();
        let notice = '\ud655\uc778\ud560 \uc218 \uc788\ub294 \uc0c1\ud0dc\uac00 \uc544\ub2c8\uc5d0\uc694';
        if (q) {
          const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='c' AND s=?").bind(QS_DONE, id, cid, QS_REP).run();
          if (r && r.meta && r.meta.changes > 0) { await addStars(DB, cid, q.pt || 1); notice = '\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + (q.pt || 1) + '\uc810\uc744 \uc92c\uc5b4\uc694'; await bump(DB, cid); later(notifyChild(env, DB, cid, { k: 'star', title: '\uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8', body: '\ubbf8\uc158\uc744 \ud574\ub0b4\uc11c \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + (q.pt || 1) + '\uc810\uc744 \ubc1b\uc558\uc5b4\uc694', tag: 'quest' })); }
        }
        return R({ screen: await questSheet(DB, pid, cid, 'c'), cid, notice });
      }
      if (v === 'kq.redo') { const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='c' AND s=?").bind(QS_ON, id, cid, QS_REP).run(); if (r && r.meta && r.meta.changes > 0) { await bump(DB, cid); later(notifyChild(env, DB, cid, { k: 'quest', title: '\ubbf8\uc158', body: '\ubd80\ubaa8\ub2d8\uc774 \ub2e4\uc2dc \ud574 \ubcf4\ub798\uc694', tag: 'quest' })); } return R({ screen: await questSheet(DB, pid, cid, 'c'), cid, notice: '\ub2e4\uc2dc \ud558\uac8c \ub3cc\ub824\ubcf4\ub0c8\uc5b4\uc694' }); }
      if (v === 'kq.accept') {                      // \ubd80\ubaa8\ub2d8 \ubbf8\uc158: \ubd80\ubaa8\uac00 \uc2b9\ub099 \u2192 \uac00\uc871\uad6c\uc131\uc6d0 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 SEND_COST \ucc28\uac10(\ubaa8\uc790\ub77c\uba74 \uc2b9\ub099\ub418\uc9c0 \uc54a\ub294\ub2e4)
        const q = await DB.prepare("SELECT pt FROM quests WHERE id=? AND cid=? AND k='p' AND s=?").bind(id, cid, QS_WAIT).first();
        let notice = '\uc774\ubbf8 \ucc98\ub9ac\ud55c \ubbf8\uc158\uc774\uc5d0\uc694';
        if (q) {
          const cost = q.pt || SEND_COST;
          const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='p' AND s=?").bind(QS_ON, id, cid, QS_WAIT).run();
          if (r && r.meta && r.meta.changes > 0) {
            if (await takeStars(DB, cid, cost)) { notice = '\uc2b9\ub099\ud588\uc5b4\uc694 \u00b7 \uac00\uc871\uad6c\uc131\uc6d0 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + cost + ' \ucc28\uac10'; await bump(DB, cid); later(notifyChild(env, DB, cid, { k: 'quest', title: '\ubbf8\uc158 \uc2b9\ub099', body: '\ubd80\ubaa8\ub2d8\uc774 \uc2b9\ub099\ud588\uc5b4\uc694 \u00b7 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8 ' + cost + ' \ucc28\uac10', tag: 'quest' })); }
            else { await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='p' AND s=?").bind(QS_WAIT, id, cid, QS_ON).run(); notice = '\uac00\uc871\uad6c\uc131\uc6d0\uc758 \uae38\ub3d9\ubb34\ud3ec\uc778\ud2b8\uac00 \ubaa8\uc790\ub77c\uc11c \uc2b9\ub099\ud560 \uc218 \uc5c6\uc5b4\uc694'; }
          }
        }
        return R({ screen: await questSheet(DB, pid, cid, 'p'), cid, notice });
      }
      if (v === 'kq.reject') {                      // \ubd80\ubaa8\ub2d8 \ubbf8\uc158: \uac70\uc808(\ucc28\uac10 \uc5c6\uc74c)
        const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='p' AND s=?").bind(QS_NO, id, cid, QS_WAIT).run();
        if (r && r.meta && r.meta.changes > 0) { await bump(DB, cid); later(notifyChild(env, DB, cid, { k: 'quest', title: '\ubbf8\uc158', body: '\uac00\uc871\uc774 \uc774\ubc88 \ubbf8\uc158\uc740 \uc5b4\ub835\ub300\uc694', tag: 'quest' })); }
        return R({ screen: await questSheet(DB, pid, cid, 'p'), cid, notice: '\uac70\uc808\ud588\uc5b4\uc694' });
      }
      if (v === 'kq.fin') {                         // \ubd80\ubaa8\ub2d8 \ubbf8\uc158: \ubd80\ubaa8\uac00 \ud574\ub0c8\ub2e4\uace0 \uc644\ub8cc \u2192 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud574\uc57c \uc885\ub8cc
        const r = await DB.prepare("UPDATE quests SET s=? WHERE id=? AND cid=? AND k='p' AND s=?").bind(QS_REP, id, cid, QS_ON).run();
        if (r && r.meta && r.meta.changes > 0) { await bump(DB, cid); later(notifyChild(env, DB, cid, { k: 'quest', title: '\ubbf8\uc158 \uc644\ub8cc', body: '\uac00\uc871\uc774 \ubbf8\uc158\uc744 \ud574\ub0c8\uc5b4\uc694. \ud655\uc778\ud574 \uc8fc\uc138\uc694', tag: 'quest' })); }
        return R({ screen: await questSheet(DB, pid, cid, 'p'), cid, notice: '\uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud558\uba74 \uc644\ub8cc\ub3fc\uc694' });
      }
      if (v === 'kq.done') return R({ screen: await questSheet(DB, pid, cid, 'p'), cid, notice: '\ubd80\ubaa8\ub2d8\uc774 \uc644\ub8cc\ub97c \ub204\ub974\uace0 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud655\uc778\ud574\uc694' });      // \uc61b \uc571 \ud638\ud658
      // \uc7a5\uc18c \ub4f1\ub85d(\uc9c0\ub3c4\ub97c 3\ucd08 \ub204\ub974\uba74 \uc0c8 \uc7a5\uc18c \u00b7 \ud540\uc744 \ub204\ub974\uba74 \uace0\uce58\uae30)
      if (v === 'kpl.new') {
        const [la, lo] = String(t).split(',').map(Number);
        if (!(la >= -85 && la <= 85 && lo >= -180 && lo <= 180) || (!la && !lo)) return bad('\uc704\uce58\uac00 \ub9de\uc9c0 \uc54a\uc544\uc694');
        if (((await DB.prepare('SELECT COUNT(*) n FROM places WHERE cid=?').bind(cid).first()) || { n: 0 }).n >= MAX_PLACES) return R({ notice: '\uc7a5\uc18c\ub294 ' + MAX_PLACES + '\uacf3\uae4c\uc9c0 \ub4f1\ub85d\ud560 \uc218 \uc788\uc5b4\uc694' });
        await newDraft(DB, pid, cid, la, lo, now);
        return R({ screen: placeSheet({ pid, cid, pl: '', la, lo, name: '', hh: 16, mm: 0, days: 31 }, false), cid, sheet: 'place', haptic: 1 });          // \ubc29\uae08 \ub9cc\ub4e0 \ucd08\uc548 \uac12\uc744 \uadf8\ub300\ub85c \uadf8\ub9b0\ub2e4(\ub2e4\uc2dc \uc77d\uc9c0 \uc54a\ub294\ub2e4)
      }
      if (v.startsWith('kp.')) {
        const pl = await DB.prepare('SELECT * FROM places WHERE id=? AND cid=?').bind(v.slice(3), cid).first();
        if (!pl) return R({ notice: '\uc5c6\ub294 \uc7a5\uc18c\uc608\uc694' });
        await DB.prepare('INSERT INTO drafts(pid,cid,pl,la,lo,name,hh,mm,days,t) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET cid=excluded.cid,pl=excluded.pl,la=excluded.la,lo=excluded.lo,name=excluded.name,hh=excluded.hh,mm=excluded.mm,days=excluded.days,t=excluded.t').bind(pid, cid, pl.id, pl.la, pl.lo, pl.name, pl.hh, pl.mm, pl.days, now).run();
        return R({ screen: placeSheet(await readDraft(DB, pid), true), cid, sheet: 'place' });
      }
      if (v.startsWith('kpl.')) {
        const d = await readDraft(DB, pid);
        if (!d) return R({ close: true });
        const name = typeof f.kpn === 'string' ? f.kpn.replace(/\s+/g, ' ').trim().slice(0, 20) : d.name;
        if (v === 'kpl.cancel') { await DB.prepare('DELETE FROM drafts WHERE pid=?').bind(pid).run(); return R({ close: true }); }
        if (v === 'kpl.t') {
          let mins = (d.hh * 60 + d.mm + (Math.round(Number(t)) || 0)) % 1440;
          if (mins < 0) mins += 1440;
          await DB.prepare('UPDATE drafts SET name=?,hh=?,mm=? WHERE pid=?').bind(name, Math.floor(mins / 60), mins % 60, pid).run();
        } else if (v === 'kpl.d') {
          const i = Math.round(Number(t));
          await DB.prepare('UPDATE drafts SET name=?,days=? WHERE pid=?').bind(name, i >= 0 && i < 7 ? d.days ^ (1 << i) : d.days, pid).run();
        } else if (v === 'kpl.del') {
          if (d.pl) { await DB.batch([DB.prepare('DELETE FROM places WHERE id=? AND cid=?').bind(d.pl, cid), DB.prepare('DELETE FROM trips WHERE pl=? AND cid=?').bind(d.pl, cid), DB.prepare('DELETE FROM drafts WHERE pid=?').bind(pid)]); await bump(DB, cid); }
          return R({ close: true, hub: 1, notice: '\uc7a5\uc18c\ub97c \uc9c0\uc6e0\uc5b4\uc694' });
        } else if (v === 'kpl.save') {
          // \uc571\uc774 \uc2dc\uac01 \u00b7 \uc694\uc77c\uc744 \ud31d\uc5c5 \uc548\uc5d0\uc11c \ubc14\ub85c \uace0\uce58\uace0 \uc800\uc7a5\ud560 \ub54c \ud568\uaed8 \ubcf4\ub0b8\ub2e4(kpm=\ubd84 0~1439 \u00b7 kpd=\uc694\uc77c \ube44\ud2b8 0~127). \uc5c6\uc73c\uba74 \uc11c\ubc84 \ucd08\uc548 \uac12.
          const km = Number(f.kpm), kd = Number(f.kpd), dd = Object.assign({}, d);
          if (f.kpm !== undefined && Number.isInteger(km) && km >= 0 && km < 1440) { dd.hh = Math.floor(km / 60); dd.mm = km % 60; }
          if (f.kpd !== undefined && Number.isInteger(kd) && kd >= 0 && kd < 128) dd.days = kd;
          if (!name) { await DB.prepare('UPDATE drafts SET name=?,hh=?,mm=?,days=? WHERE pid=?').bind('', dd.hh, dd.mm, dd.days, pid).run(); return R({ screen: placeSheet(Object.assign({}, dd, { name: '' }), !!d.pl, '\uc7a5\uc18c \uc774\ub984\uc744 \uc801\uc5b4 \uc8fc\uc138\uc694'), cid }); }
          if (d.pl) await DB.prepare('UPDATE places SET name=?,la=?,lo=?,hh=?,mm=?,days=? WHERE id=? AND cid=?').bind(name, dd.la, dd.lo, dd.hh, dd.mm, dd.days, d.pl, cid).run();
          else await DB.prepare('INSERT INTO places(id,cid,name,la,lo,hh,mm,days,t) VALUES(?,?,?,?,?,?,?,?,?)').bind(rid(), cid, name, dd.la, dd.lo, dd.hh, dd.mm, dd.days, now).run();
          await DB.prepare('DELETE FROM drafts WHERE pid=?').bind(pid).run();
          plCache.delete(cid);
          await tripsSync(DB, cid, now);
          await bump(DB, cid);
          return R({ close: true, hub: 1, notice: name + ' \uc77c\uc815\uc744 \uc800\uc7a5\ud588\uc5b4\uc694' });
        }
        return R({ screen: placeSheet(await readDraft(DB, pid), !!d.pl), cid });
      }
      if (v.startsWith('kc.') && kids.some((k) => k.cid === v.slice(3))) return R({ screen: await hubScreen(DB, pid, v.slice(3), now), cid: v.slice(3) });   // \uac00\uc871\uad6c\uc131\uc6d0 \uce69
      return bad('\uc5c6\ub294 \ud589\ub3d9\uc774\uc5d0\uc694', 404);
    }
    const cid = body.cid || url.searchParams.get('cid');
    if (!okId(cid) || !(await isLinked(DB, cid, pid))) return bad('\uc5f0\uacb0\ub418\uc9c0 \uc54a\uc740 \uac00\uc871\uad6c\uc131\uc6d0\uc774\uc5d0\uc694', 403);
    if (p === '/p/loc' && m === 'GET') {
      if (!(await locOk(DB, pid, now))) return J({ ok: true, loc: null });
      const r = await DB.prepare('SELECT la,lo,acc,t FROM loc WHERE cid=?').bind(cid).first();
      if (r) await lbsLog(DB, cid, pid, 'v', now, 60000);
      return J({ ok: true, loc: r || null });
    }
    if (p === '/p/chat' && m === 'GET') {
      const rows = (await DB.prepare('SELECT f,x,t FROM chat WHERE cid=? AND t>=? ORDER BY id ASC LIMIT ?').bind(cid, now - CHAT_KEEP, MAX_CHAT).all()).results || [];
      return J({ ok: true, chat: rows });
    }
    if (p === '/p/chat' && m === 'POST') {
      const x = txt(body.x);
      if (!x) return bad('\ub0b4\uc6a9\uc774 \uc5c6\uc5b4\uc694');
      await prune(DB, cid, now);
      const pn_ = await pnOf(DB, pid); await DB.prepare('INSERT INTO chat(cid,f,x,t,pn) VALUES(?,?,?,?,?)').bind(cid, 'p', x, now, pn_).run();
      await bump(DB, cid); await markRd(DB, cid, 'p', pid);          // s543: \uc571 \uc548 \ubcf4\ub0b4\uae30(kc.send \ub4f1)\ucc98\ub7fc \ubcf4\ub0b8 \ubd80\ubaa8\ub294 \uc77d\uc740 \uac83\uc73c\ub85c \u2014 \uc544\ub2c8\uba74 \uac00\uc871\uad6c\uc131\uc6d0 \ud654\uba74\uc5d0 '1' \uc774 \ub0a8\ub294\ub2e4
      later(notifyChild(env, DB, cid, { k: 'chat', title: pn_ || '\ubd80\ubaa8\ub2d8', body: cut(x, 80), tag: 'chat' }));
      return J({ ok: true });
    }
    if (p === '/p/quests' && m === 'GET') {       // s: \uac00\uc871\uad6c\uc131\uc6d0 \ubbf8\uc158(k=c) 0 \ub300\uae30 \u00b7 1 \uac00\uc871\uad6c\uc131\uc6d0\uc774 \ud574\ub0c8\ub2e4\uace0 \uc54c\ub9bc(\ud655\uc778 \ud544\uc694) \u00b7 2 \ud655\uc778\ud568 / \ubd80\ubaa8\ub2d8 \ubbf8\uc158(k=p) 0 \ub300\uae30 \u00b7 1 \ubd80\ubaa8\uac00 \ud574\ub0c8\ub2e4\uace0 \ud45c\uc2dc
      const rows = (await DB.prepare('SELECT id,k,x,s,pt,t FROM quests WHERE cid=? ORDER BY t DESC LIMIT ?').bind(cid, MAX_QUEST).all()).results || [];
      return J({ ok: true, quests: rows, stars: await starsOf(DB, cid) });
    }
    if (p === '/p/stars' && m === 'GET') return J({ ok: true, stars: await starsOf(DB, cid) });
    if (p === '/p/places' && m === 'GET') {
      const rows = (await DB.prepare('SELECT id,name,la,lo,hh,mm,days FROM places WHERE cid=? ORDER BY hh,mm').bind(cid).all()).results || [];
      return J({ ok: true, places: rows });
    }
    if (p === '/p/unlink' && m === 'POST') {
      await DB.batch([DB.prepare('DELETE FROM links WHERE cid=? AND pid=?').bind(cid, pid)]);
      if ((await linkedCount(DB, cid)) === 0) await DB.batch([DB.prepare('DELETE FROM loc WHERE cid=?').bind(cid), DB.prepare('DELETE FROM locs WHERE cid=?').bind(cid), DB.prepare('DELETE FROM trk WHERE cid=?').bind(cid), DB.prepare('DELETE FROM routes WHERE cid=?').bind(cid), DB.prepare('DELETE FROM rtst WHERE cid=?').bind(cid), DB.prepare('DELETE FROM cst WHERE cid=?').bind(cid), DB.prepare('DELETE FROM stops WHERE cid=?').bind(cid), DB.prepare('DELETE FROM zt WHERE k LIKE ?').bind(cid + ':%'), DB.prepare('DELETE FROM drafts WHERE cid=?').bind(cid), DB.prepare('DELETE FROM places WHERE cid=?').bind(cid), DB.prepare('DELETE FROM trips WHERE cid=?').bind(cid), DB.prepare('DELETE FROM cheers WHERE cid=?').bind(cid), DB.prepare('DELETE FROM evs WHERE cid=?').bind(cid), DB.prepare('DELETE FROM calls WHERE cid=?').bind(cid)]);
      await bump(DB, cid);
      return J({ ok: true });
    }
    return bad('\uc5c6\ub294 \uae38\uc774\uc5d0\uc694', 404);
  }
  return bad('\uc5c6\ub294 \uae38\uc774\uc5d0\uc694', 404);
}

export { gdScreen };          // s415: \ubd80\ubaa8 \uc571\uc774 \uccab \ud654\uba74(\ubcf4\ud638\uc790 \ud655\uc778 \ud31d\uc5c5)\uc744 \ud1b5\uc2e0 \uc5c6\uc774 \ubc14\ub85c \ub744\uc6b0\ub824\uace0 \uc774 \ubaa8\uc591\uc744 \ubcf5\uc0ac\ud574 \uac04\ub2e4 \u2014 \uc2dc\ud5d8\uc774 \uac19\uc740\uc9c0 \ud655\uc778\ud55c\ub2e4
/** s589: \uc9c0\ub09c \uacbd\ub85c\uc758 \uc2dc\uac01 \ud540\uc740 \uc0c8 \uae38\ub3d9\ubb34(x-ui 2 \uc774\uc0c1)\ub9cc \uc81c\ub300\ub85c \uadf8\ub9b0\ub2e4. \uc61b \uae38\ub3d9\ubb34\ub294 \ud540 \uae00\uc744 \ub124 \uae00\uc790\uc5d0\uc11c \uc798\ub77c '09:20' \uc774 '09:2' \ub85c \ubcf4\uc774\ubbc0\ub85c, \uc61b \uc571\uc5d0\ub294 \uc804\ucc98\ub7fc \ucd9c\ubc1c \u00b7 \ub3c4\ucc29\ub9cc(\ud558\ub8e8 \ubcf4\uae30\uc758 \ub4e4\ub978 \uacf3\uc740 \ubc88\ud638\ub85c) \uc900\ub2e4. */
function oldPins(n) {
  if (Array.isArray(n)) { n.forEach(oldPins); return; }
  if (!n || typeof n !== 'object') return;
  if (n.t === 'tmap' && Array.isArray(n.pts)) {
    let i = 0;
    n.pts = n.pts.filter((p) => p.k !== 't' || p.l).map((p) => (p.k === 't' ? { ...p, k: 's', n: String(++i) } : p.k === 'a' || p.k === 'b' ? { ...p, k: 's', n: p.k === 'a' ? '\ucd9c' : '\ub3c4' } : p));
    return;
  }
  for (const k in n) oldPins(n[k]);
}
async function forOldApp(req, url, res) {
  if (!/^\/p\/(screen|wait|act)$/.test(url.pathname) || Number(req.headers.get('x-ui') || 0) >= 2 || res.status !== 200 || res.webSocket) return res;
  const tx = await res.clone().text();
  if (!/"k":"[tab]"/.test(tx)) return res;
  const j = JSON.parse(tx); oldPins(j.screen);
  return new Response(JSON.stringify(j), { status: 200, headers: res.headers });
}
export default {
  async scheduled(event, env, ctx) {
    CTX = ctx; ENVG = env;
    ctx.waitUntil(cron(env).catch(() => {}));
  },
  async fetch(req, env, ctx) {
    CTX = ctx; ENVG = env;
    try {
      const url = new URL(req.url);
      return await forOldApp(req, url, await handle(req, env, url));
    } catch (e) {
      return J({ ok: false, err: 'server', msg: String((e && e.message) || e).slice(0, 200) }, 500);
    }
  },
};
