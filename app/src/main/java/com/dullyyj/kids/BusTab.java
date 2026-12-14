package com.dullyyj.kids;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.location.Location;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.text.InputFilter;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.dullyyj.subway.KidsBridge;
import com.dullyyj.subway.MapCore;
import com.dullyyj.subway.NetPost;
import com.dullyyj.subway.ScreenCore;
import com.dullyyj.subway.ScreenView;
import com.dullyyj.subway.ShellCore;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;

/**
 * 버스 탭 — 길동무(subway-app native-shell ShellActivity)의 버스 탭과 같은 흐름.
 * 상태와 받기는 길동무의 것을 그대로 쓴다(MapCore · NetPost · ShellCore — 빌드 때 가져온다). 화면 글은 같은 서버(route-v2 /screen/map)가 만든다.
 * 여기 있는 것은 길동무 껍데기의 버스 부분을 옮긴 것: 받는 차례 · 갱신 박자 · 다시 받기 · 화면 보관 · 노선 상세 · 별명.
 * 패밀리에 없는 것: 출발 · 도착 고르기(길찾기) · 타고 가는 중 — 노선 상세에는 np:1 을 실어 선택 단추를 뺀다.
 * 길동무를 고칠 때 함께 볼 곳: loadMapBodyRound · mapBodyApply · fetchBusNeed · busArrCheck · brRound.
 */
final class BusTab {
    /** 화면을 쥔 쪽(MapPane)이 알려 주는 것. */
    interface Host {
        /** 버스 탭이 지금 눈에 보이는가(앱이 앞에 있고, 노선도 탭이고, 버스 쪽). */
        boolean busVisible();
    }

    private static final double BUS_MOVE_DEG = 0.0005, BUS_FAR_DEG = 0.0015;
    private static final long LIVE_FRESH_MS = 20000L, LOC_BUDGET_MS = 1300L, BUS_POLL_MS = 30000L;
    private static final long BUS_ARR_NEAR_MS = 15000L, BUS_ARR_MID_MS = 30000L, BUS_ARR_FAR_MS = 90000L, BUS_ARR_BEAT_MS = 5000L, BUS_ARR_RETRY_MS = 8000L, BUS_RESUME_MS = 15000L;
    private static final long BUS_HOLD_MS = 300000L, BR_POLL_MS = 60000L, BR_TICK_MS = 10000L, BR_CACHE_MS = 7L * 24L * 3600000L;
    private static final long[] BUS_EMPTY_WAIT = {1500L, 3000L, 4500L, 8000L, 8000L, 12000L};

    private final Context ctx;
    private final Host host;
    private final float dpr;
    private final Handler main = new Handler(Looper.getMainLooper());
    final FrameLayout box;                     // 버스 화면 + 정류장 지도 + 안내 글(MapPane 이 통째로 밀고 숨긴다)
    final ScreenView body;
    private final TextView note;
    private final PrefStore store;
    final MapCore map;
    private final KidsBridge.Loc loc;
    private KidsBridge.StopMap stopMap;

    private boolean active;                    // 버스 탭에 들어와 있다(leave 로 나간다)
    private boolean entering;                  // 들어오는 중(곧 보인다)
    private boolean appFront = true, destroyed;

    // ── 길동무 ShellActivity 의 버스 상태 그대로 ──
    private long busAt = 0L, busFailAt = 0L, busRefAt, busHoldAt = -1L, preConnAt, warmAt;
    private boolean busRefreshing, busTicking, busArrTicking, busKeepArrived, busPaintFly, busPaintDirty;
    private int seqMapB, busRetryN, busEmptyN;
    private volatile int busBadFetch;
    private String skelSig = "";
    private double[] hubLL;
    private long hubAt, liveAt;
    private Location liveLoc;
    private boolean locating;

    // ── 화면 글 올리기 ──
    private String shownJson = "";
    private boolean skel;
    private int retryN;
    private Object retryTok;

    BusTab(Context c, Host h) {
        ctx = c;
        host = h;
        dpr = c.getResources().getDisplayMetrics().density;
        store = new PrefStore(c);
        map = new MapCore(store);
        map.primary = true;
        store.put(MapCore.K_MODE, map.mode());
        loc = new KidsBridge.Loc(c);
        box = new FrameLayout(c);
        body = new ScreenView(c);
        body.setDpr(dpr);
        body.setListener(new Listener(false));
        box.addView(body, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        note = new TextView(c);
        note.setTextSize(14f);
        note.setGravity(Gravity.CENTER);
        note.setVisibility(View.GONE);
        box.addView(note, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        body.setPullHost(new ScreenView.PullHost() {                  // 아래로 당겨 새로고침
            @Override
            public boolean canPull() {
                return "bus".equals(map.mode());
            }

            @Override
            public void onPull() {
                act("mp.rf");
            }
        });
        body.setReorderHost(new ScreenView.ReorderHost() {             // 주변 정류장 카드 끌어서 순서 바꾸기
            @Override
            public void onReorder(String[] keys, int[] perm) {
                reorderNear(keys, perm);
            }
        });
        if (c instanceof Activity) {
            try {
                stopMap = new KidsBridge.StopMap((Activity) c, box, body, dpr);
                stopMap.start();
            } catch (Throwable t) {
                stopMap = null;                                        // 지도를 못 만들면 화면 글의 타일 그림이 보인다
            }
        }
        loadCache();
    }

    // ═════════════ MapPane 이 부르는 것 ═════════════
    boolean needsSeed() {
        return map.busLL == null;
    }

    boolean isActive() {
        return active;
    }

    /** 버스 탭에 들어왔다(아래 탭에서) — 길동무 loadSlot(S_MAPB). 이미 들어와 있으면 아무것도 하지 않는다. */
    void enter() {
        if (destroyed) return;
        if (active && !needsSeed()) return;
        active = true;
        entering = true;
        try {
            seedMapLoc();
            resetRetry();
            boolean shown = hasContent() || showCached();
            if (!shown) showSkeleton();
            if (!(shown && busReturnQuiet())) loadMapBodyFast(shown);
        } finally {
            entering = false;
        }
    }

    /** 지하철에서 버스로 돌아왔다 — 길동무 reloadMap. */
    void switchedIn() {
        active = true;
        entering = true;
        try {
            map.cat("m:bus");
            seedMapLoc();
            boolean shown = showCached() || hasContent();
            if (!shown) showSkeleton();
            resetRetry();
            if (shown && showing() && busRestoreHeld()) {
                // s505: 받아 둔 도착정보로 시간만 줄인다
            } else if (shown && showing() && System.currentTimeMillis() - busAt > ShellCore.BUS_FRESH_MS) {
                busRefresh();
            } else {
                loadMapBodyFast(shown);
            }
        } finally {
            entering = false;
        }
    }

    /** 지하철로 바꾼다 — 버스 글은 들고 있는다(MapCore.cat). */
    void switchedOut() {
        map.cat("m:subway");
        active = false;
        closeSheet();
    }

    /** 다른 아래 탭으로 갔다(화면이 가려졌다). */
    void leave() {
        if (!active) return;
        active = false;
    }

    /** 화면이 실제로 보이기 시작했다. */
    void shown() {
        if (active && showing()) busResume();
    }

    void appFront(boolean front) {
        if (front == appFront) return;
        appFront = front;
        if (stopMap != null) {
            if (front) stopMap.start();
            else stopMap.stop();
        }
        if (front) {
            if (active) busResume();
            brResume();
        } else {
            main.removeCallbacks(brTick);
            brTicking = false;
        }
    }

    void setTheme(String theme) {
        boolean changed = !theme.equals(ShellCore.theme(store));
        store.put(ShellCore.K_THEME, theme);
        int[] pal = ShellCore.palette(theme);
        body.setPalette(pal);
        box.setBackgroundColor(pal[0]);
        note.setTextColor(pal[4]);
        if (changed) {
            shownJson = "";
            busAt = 0L;
            if (active) {
                if (!showCached()) showSkeleton();
                loadMapBodyFast(hasContent());
            }
        }
    }

    /** 홈에서 미리 준비한다(길동무 warmBusStructure): 이 동네 정류장 목록 · 도착정보 주소 · 뼈대를 받아 둔다. */
    void prewarm() {
        if (destroyed || !MapCore.VW_NEAR.equals(map.busView())) return;
        double[] ll = ShellCore.lastLocFresh(store, 30L * 60000L, System.currentTimeMillis());
        if (ll == null && Core.engine != null && Core.engine.hasFix()) ll = Core.engine.where();
        if (ll != null) warmStructure(ll[0], ll[1]);
    }

    void destroy() {
        destroyed = true;
        active = false;
        seqMapB++;
        closeSheet();
        main.removeCallbacksAndMessages(null);
        loc.cancel();
        if (stopMap != null) stopMap.destroy();
    }

    void closeSheet() {
        brStop();
        Dialog d = sheet;
        sheet = null;
        sheetView = null;
        if (d != null) {
            try {
                d.dismiss();
            } catch (Throwable t) {
                // 이미 닫힘
            }
        }
    }

    private void resetRetry() {
        busRetryN = 0;
        busEmptyN = 0;
        retryN = 0;
        main.removeCallbacks(busEmptyRun);
    }

    // ═════════════ 위치(길동무 위치 허브의 버스 부분) ═════════════
    private interface LocCb {
        void fix(Location l);

        void fail(boolean noperm);
    }

    private boolean hasLocPerm() {
        return ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private static boolean farLL(double[] a, double la, double lo, double deg) {
        return a == null || Math.abs(a[0] - la) > deg || Math.abs(a[1] - lo) > deg;
    }

    private double[] liveLL() {
        return liveLoc != null && System.currentTimeMillis() - liveAt < 60000L ? new double[] {liveLoc.getLatitude(), liveLoc.getLongitude()} : null;
    }

    private void liveSet(Location l) {
        if (l == null || destroyed) return;
        liveLoc = l;
        liveAt = System.currentTimeMillis();
        ShellCore.lastLocPut(store, l.getLatitude(), l.getLongitude(), liveAt);
        hubLL = new double[] {l.getLatitude(), l.getLongitude()};
        hubAt = liveAt;
        busLocFollow(l.getLatitude(), l.getLongitude());
    }

    private Location bestKnownLoc() {
        long now = System.currentTimeMillis();
        if (liveLoc != null && now - liveAt < 300000L) return liveLoc;
        double[] ll = hubLL != null && now - hubAt < 300000L ? hubLL : map.busLL;
        if (ll == null && Core.engine != null && Core.engine.hasFix()) ll = Core.engine.where();
        if (ll == null) return null;
        Location l = new Location("known");
        l.setLatitude(ll[0]);
        l.setLongitude(ll[1]);
        return l;
    }

    /** 현재 위치. fresh 면 방금 받아 둔 것을 쓰지 않는다. 1.3초 안에 안 오면 가장 최근에 아는 위치로 먼저 진행한다. */
    private void locate(final boolean fresh, final LocCb cb) {
        if (!hasLocPerm()) {
            Location b = bestKnownLoc();                             // 권한이 없으면 가족 위치 공유가 알던 것이라도
            if (b != null) cb.fix(b);
            else cb.fail(true);
            return;
        }
        if (!fresh && liveLoc != null && System.currentTimeMillis() - liveAt < LIVE_FRESH_MS) {
            cb.fix(liveLoc);
            return;
        }
        final boolean[] done = {false};
        loc.current(1000L, 8000L, new KidsBridge.Fix() {
            @Override
            public void fix(Location l) {
                liveSet(l);                                           // 늦게 온 새 위치는 허브가 이어 받는다
                if (done[0]) return;
                done[0] = true;
                cb.fix(l);
            }

            @Override
            public void fail() {
                if (done[0]) return;
                done[0] = true;
                Location b = bestKnownLoc();
                if (b != null) cb.fix(b);
                else cb.fail(false);
            }
        });
        main.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (done[0] || destroyed) return;
                Location b = bestKnownLoc();
                if (b != null) {
                    done[0] = true;
                    cb.fix(b);
                }
            }
        }, LOC_BUDGET_MS);
    }

    private void seedMapLoc() {
        if (map.busLL != null) {                                      // 방금 받은 더 새 위치가 165m 넘게 다르면 그쪽으로
            double[] fr = liveLL();
            if (fr == null && hubLL != null && System.currentTimeMillis() - hubAt < 120000L) fr = hubLL;
            if (fr != null && MapCore.VW_NEAR.equals(map.busView()) && farLL(map.busLL, fr[0], fr[1], BUS_FAR_DEG)) map.setBusLoc(fr[0], fr[1]);
        } else {
            double[] seed = liveLL();
            if (seed == null) seed = ShellCore.lastLocFresh(store, 30L * 60000L, System.currentTimeMillis());
            if (seed == null && Core.engine != null && Core.engine.hasFix()) seed = Core.engine.where();      // 가족 위치 공유가 알고 있는 위치
            if (seed != null) map.setBusLoc(seed[0], seed[1]);
            else if (hasLocPerm()) {
                loc.lastKnown(5L * 60000L, new KidsBridge.Fix() {
                    @Override
                    public void fix(Location l) {
                        if (map.busLL != null || !active || destroyed) return;
                        map.setBusLoc(l.getLatitude(), l.getLongitude());
                        hideNote();
                        loadMapBody(true);
                    }

                    @Override
                    public void fail() {
                    }
                });
            }
        }
        if (map.busLL == null) showNote(hasLocPerm() ? "내 위치를 확인하는 중이에요…" : "내 위치를 아직 몰라요. 설정에서 위치 권한을 허용해 주세요");
        else hideNote();
        if (locating) return;
        locating = true;
        locate(false, new LocCb() {
            @Override
            public void fix(Location l) {
                locating = false;
                if (!active || destroyed) return;
                if (map.busLL == null) {
                    map.setBusLoc(l.getLatitude(), l.getLongitude());
                    hideNote();
                    loadMapBody(true);
                } else if (farLL(map.busLL, l.getLatitude(), l.getLongitude(), BUS_MOVE_DEG)) {
                    busMove(l.getLatitude(), l.getLongitude());
                }
            }

            @Override
            public void fail(boolean noperm) {
                locating = false;
                if (map.busLL == null) showNote(noperm ? "위치 권한이 필요해요" : "현재 위치를 찾지 못했어요");
            }
        });
    }

    private void busLocFollow(double la, double lo) {
        if (!"bus".equals(map.mode()) || !farLL(map.busLL, la, lo, BUS_MOVE_DEG)) return;
        if (!(active && showing())) {
            if (MapCore.VW_NEAR.equals(map.busView()) || map.busLL == null) map.setBusLoc(la, lo);
            return;
        }
        if (!MapCore.VW_NEAR.equals(map.busView()) && map.busLL != null) return;
        if (map.busLL == null || map.stopCount() == 0) {             // 처음 그릴 때만 — 정류장이 떠 있으면 새로고침 단추로만 다시 찾는다
            map.setBusLoc(la, lo);
            loadMapBodyFast(hasContent());
        }
    }

    private void busMove(double la, double lo) {
        boolean quiet = showing() && map.stopCount() > 0 && MapCore.VW_NEAR.equals(map.busView());
        if (quiet) return;                                            // s231: 보는 중에는 자동으로 다시 찾지 않는다
        map.setBusLoc(la, lo);
        loadMapBody(true);
    }

    private void showNote(String s) {
        note.setText(s);
        note.setVisibility(View.VISIBLE);
    }

    private void hideNote() {
        note.setVisibility(View.GONE);
    }

    // ═════════════ 버스 본문 받기(길동무 loadMapBody…) ═════════════
    private boolean showing() {
        return active && (entering || host.busVisible()) && "bus".equals(map.mode()) && map.busLL != null;
    }

    private boolean busShowing() {
        return showing() && "bus".equals(map.view);
    }

    private void loadMapBody(boolean keep) {
        if (map.busLL == null) return;
        if (busRefreshing) map.restoreArrivals();
        busRefreshing = false;
        loadMapBodyRound(keep, 0);
    }

    private void loadMapBodyFast(boolean keep) {
        if (map.busLL == null) return;
        if (busRefreshing) map.restoreArrivals();
        busRefreshing = false;
        preconnectBus();
        if (!keep) map.clearArrivals();
        List<String[]> sp = map.speculativeNeed();
        if (!sp.isEmpty()) {
            map.busNeed.clear();
            map.busNeed.addAll(sp);
            busAt = System.currentTimeMillis();
            fetchBusNeed(keep, 0, ++seqMapB, true);                  // 먼저 온 정류장부터 바로 그린다
            return;
        }
        loadMapBodyRound(keep, 0);
    }

    private void preconnectBus() {
        long now = System.currentTimeMillis();
        if (now - preConnAt < 20000L) return;
        preConnAt = now;
        if (now - warmAt >= 90000L) {
            warmAt = now;
            bg("kids-routewarm", new Runnable() {
                @Override
                public void run() {
                    NetPost.get(ShellCore.BASE + "/warm", 25000);
                }
            });
        }
        bg("kids-preconn", new Runnable() {
            @Override
            public void run() {
                NetPost.get(ShellCore.BUS_BASE + "/health", 4000);
            }
        });
        bg("kids-preconn2", new Runnable() {
            @Override
            public void run() {
                NetPost.get(ShellCore.BASE + "/health", 4000);
            }
        });
    }

    private static void bg(String name, final Runnable r) {
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    r.run();
                } catch (Throwable ignored) {
                    // 덤 통신 — 실패해도 화면에는 영향 없다
                }
            }
        }, name);
        t.setDaemon(true);
        t.start();
    }

    private void saveBusSkeleton() {
        if (!"bus".equals(map.mode()) || !MapCore.VW_NEAR.equals(map.busView()) || map.stopCount() == 0) return;
        final String cell = map.stopsCell(), sig = cell + "|" + map.stopSig();
        if (cell.length() == 0 || sig.equals(skelSig)) return;
        skelSig = sig;
        final String json = map.bodyRequest(ShellCore.CAP, ShellCore.theme(store), true), key = ShellCore.busSkelKey(store);
        bg("kids-bsk", new Runnable() {
            @Override
            public void run() {
                NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", json, 8000);
                final String txt = r.status == 200 && r.body != null ? r.body : "";
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (txt.length() == 0) {
                            skelSig = "";
                            return;
                        }
                        store.put("bsk_cell", cell);
                        cachePut(key, txt);
                    }
                });
            }
        });
    }

    private void loadMapBodyRound(final boolean keep, final int round) {
        if (destroyed) return;
        final int my = ++seqMapB;
        map.svb = busRefreshing ? 2500 : 300;
        map.busFailShow = busRetryN >= 3;
        final String json = map.bodyRequest(ShellCore.CAP, ShellCore.theme(store));
        final boolean dual = round == 0 && !busRefreshing;           // 정류장만 먼저(0.3초) + 도착정보까지 한 번에(2.2초)를 함께 보낸다
        String jf = "";
        if (dual) {
            map.svb = 2200;
            jf = map.bodyRequest(ShellCore.CAP, ShellCore.theme(store));
            map.svb = 300;
        }
        final String jsonFull = jf;
        final boolean[] st = new boolean[4];                          // 0: 정류장만 화면을 그렸다 · 1: 전체 요청이 끝났다 · 2: 전체 요청이 성공했다
        bg("kids-mapb", new Runnable() {
            @Override
            public void run() {
                NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", json, 12000);
                final String txt = r.status == 200 && r.body != null ? r.body : "";
                warm(txt);
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (my != seqMapB) return;
                        if (dual && st[2]) return;
                        final boolean wait = dual && !st[1];
                        if (wait && txt.length() == 0) st[3] = true;           // 먼저 보낸 쪽이 먼저 실패 — 마무리는 전체 요청 몫
                        mapBodyApply(keep, round, my, txt, wait, false);
                        if (wait && txt.length() > 0) {
                            st[0] = true;
                            busEarly(my, st);
                        }
                    }
                });
            }
        });
        if (dual) bg("kids-mapfull", new Runnable() {
            @Override
            public void run() {
                NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", jsonFull, 5000);
                final String txt = r.status == 200 && r.body != null ? r.body : "";
                warm(txt);
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (my != seqMapB) return;
                        st[1] = true;
                        if (txt.length() > 0) {
                            st[2] = true;
                            mapBodyApply(keep || st[0], round, my, txt, false, st[0]);
                            return;
                        }
                        if (st[0] && !map.busNeed.isEmpty()) fetchBusNeed(keep, round, my, true);
                        else if (st[3]) mapBodyApply(keep, round, my, "", false, false);      // s540: 둘 다 실패 — 다시 받기 · 안내 화면으로 (없으면 로딩 모양에서 멈춘다)
                    }
                });
            }
        });
    }

    private void mapBodyApply(final boolean keep, final int round, final int my, final String txt, final boolean deferNeed, final boolean progressive) {
        if (my != seqMapB) return;
        if (deferNeed && txt.length() == 0) return;
        if (txt.length() == 0 && busRefreshing) {
            busFail();
            return;
        }
        if (txt.length() == 0 && !busRefreshing && map.stopCount() == 0 && showing() && busRetryN < 3) {      // 정류장을 못 받았다 — 1.5 · 3 · 4.5초 뒤 처음부터
            busRetryN++;
            main.postDelayed(new Runnable() {
                @Override
                public void run() {
                    if (my == seqMapB && showing() && !busRefreshing) loadMapBodyRound(keep, 0);
                }
            }, 1500L * busRetryN);
            return;
        }
        if (txt.length() > 0) map.onScreen(txt);
        if (busRefreshing && map.svFail > 0 && round == 0 && map.fillFromStash() > 0) {
            loadMapBodyRound(true, 1);
            return;
        }
        final boolean shownNow = round >= MapCore.BUS_ROUNDS || progressive || map.needOptionalOnly() || !(keep && txt.length() > 0 && !map.busNeed.isEmpty());
        if (shownNow) {
            body.setSourceAge(map.arrAge());
            present(txt, keep);
        }
        if ("bus".equals(map.view)) {
            if (round == 0) busAt = System.currentTimeMillis();
            startBusTick();
            if (txt.length() > 0 && map.stopCount() > 0) map.saveStopsCache();
        }
        if (deferNeed) return;
        if (txt.length() > 0 && !map.busNeed.isEmpty() && round < MapCore.BUS_ROUNDS) {
            fetchBusNeed(keep, round, my, shownNow && !busRefreshing);
        } else {
            if (busRefreshing) busOk();
            if (txt.length() > 0 && "bus".equals(map.view) && map.busNeed.isEmpty()) {
                brPrefetch();
                saveBusSkeleton();
            }
            if ((map.svFail > 0 || busBadFetch > 0) && !busRefreshing && busShowing() && busRetryN < 3) {       // 몇 곳이 비었다 — 그 곳만 다시
                busRetryN++;
                main.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        if (busShowing() && !busRefreshing) busRefresh();
                    }
                }, 1500L * busRetryN);
            } else if (map.svFail == 0 && busBadFetch == 0) {
                busRetryN = 0;
                busEmptyCheck();
            }
            busBadFetch = 0;
        }
    }

    /** 정류장만 먼저 온 뒤 전체 요청이 0.7초 안에 안 오면 가까운 정류장 도착정보를 기기가 직접 한 번 더 받는다. */
    private void busEarly(final int my, final boolean[] st) {
        main.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (my != seqMapB || st[1] || busRefreshing || !busShowing()) return;
                final List<String[]> pick = new ArrayList<String[]>();
                for (String[] n : map.busNeed) if (pick.size() < 3 && n != null && n.length > 1 && n[0] != null && n[0].matches("a[0-2]") && n[1] != null && n[1].length() > 0) pick.add(n);
                for (final String[] n : pick) {
                    bg("kids-buse", new Runnable() {
                        @Override
                        public void run() {
                            NetPost.Res r = MapCore.busGet(n[0], n[1], 8000, 5000);
                            final String got = r != null && r.status == 200 && r.body != null ? r.body : "";
                            if (got.length() == 0) return;
                            main.post(new Runnable() {
                                @Override
                                public void run() {
                                    if (my != seqMapB || busRefreshing) return;
                                    map.addBusRes(n[0], got);
                                    busPaint(my);
                                }
                            });
                        }
                    });
                }
            }
        }, 700L);
    }

    /** 정류장마다 도착정보가 오는 대로 그 카드만 채운다. */
    private void busPaint(final int my) {
        if (busPaintFly) {
            busPaintDirty = true;
            return;
        }
        busPaintFly = true;
        final String json = map.bodyRequest(ShellCore.CAP, ShellCore.theme(store));
        bg("kids-buspaint", new Runnable() {
            @Override
            public void run() {
                NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", json, 8000);
                final String txt = r.status == 200 && r.body != null ? r.body : "";
                warm(txt);
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        busPaintFly = false;
                        if (my == seqMapB && txt.length() > 0 && !busRefreshing && busShowing()) {
                            body.setSourceAge(map.arrAge());
                            present(txt, true);
                        }
                        if (busPaintDirty) {
                            busPaintDirty = false;
                            if (my == seqMapB) busPaint(my);
                        }
                    }
                });
            }
        });
    }

    private void fetchBusNeed(final boolean keep, final int round, final int my, final boolean partial) {
        final List<String[]> need = new ArrayList<String[]>(map.busNeed);
        bg("kids-mapbus", new Runnable() {
            @Override
            public void run() {
                final String[] got = new String[need.size()];
                Thread[] ts = new Thread[need.size()];
                for (int i = 0; i < need.size(); i++) {
                    final int k = i;
                    ts[i] = new Thread(new Runnable() {
                        @Override
                        public void run() {
                            NetPost.Res r = MapCore.busGet(need.get(k)[0], need.get(k)[1], 8000, 5000);
                            final String b = r != null && r.status == 200 && r.body != null ? r.body : "";
                            got[k] = b;
                            if (partial && b.length() > 0) main.post(new Runnable() {
                                @Override
                                public void run() {
                                    if (my != seqMapB || busRefreshing) return;
                                    map.addBusRes(need.get(k)[0], b);
                                    busPaint(my);
                                }
                            });
                        }
                    });
                    ts[i].start();
                }
                for (Thread t : ts) {
                    try {
                        t.join(20000);
                    } catch (InterruptedException e) {
                        break;
                    }
                }
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (my != seqMapB) return;
                        int badN = 0;
                        for (int i = 0; i < need.size(); i++) if ((got[i] == null || got[i].length() == 0) && MapCore.coreKey(need.get(i)[0])) badN++;
                        if (busRefreshing && badN > 0) busKeepArrived = true;
                        busBadFetch = badN;
                        for (int i = 0; i < need.size(); i++) map.addBusRes(need.get(i)[0], got[i] == null ? "" : got[i]);
                        if (busRefreshing && busKeepArrived && round + 1 >= MapCore.BUS_ROUNDS) map.fillFromStash();
                        busKeepArrived = false;
                        map.rememberNeed(need);
                        map.busNeed.clear();
                        loadMapBodyRound(true, round + 1);
                    }
                });
            }
        });
    }

    private final Runnable busEmptyRun = new Runnable() {
        @Override
        public void run() {
            if (busShowing() && !busRefreshing && map.emptyArrCount() > 0) busRefresh();
        }
    };

    private void busEmptyCheck() {
        main.removeCallbacks(busEmptyRun);
        if (busRefreshing || !busShowing()) return;
        if (map.emptyArrCount() == 0) {
            busEmptyN = 0;
            return;
        }
        if (busEmptyN >= BUS_EMPTY_WAIT.length) return;
        main.postDelayed(busEmptyRun, BUS_EMPTY_WAIT[busEmptyN++]);
    }

    // ═════════════ 갱신 박자 ═════════════
    private void busEnd() {
        busRefreshing = false;
        startBusTick();
    }

    private void busFail() {
        map.restoreArrivals();
        busFailAt = System.currentTimeMillis();
        busEnd();
    }

    private void busOk() {
        busFailAt = 0L;
        map.commitArrivals();
        busEnd();
    }

    private void busRefresh() {
        if (map.busLL == null) return;
        if (busRefreshing && System.currentTimeMillis() - busRefAt < 20000L) return;
        busRefreshing = true;
        busRefAt = System.currentTimeMillis();
        busAt = busRefAt;
        map.dropArrivals();
        final List<String[]> spec = map.speculativeNeed();
        if (spec.isEmpty()) {
            loadMapBodyRound(true, 0);
            return;
        }
        final int sq = seqMapB;
        bg("kids-busspec", new Runnable() {
            @Override
            public void run() {
                final String[] got = fetchAll(spec, 5000, 4000);
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (sq != seqMapB) return;
                        boolean bad = false;
                        for (int i = 0; i < got.length; i++) if ((got[i] == null || got[i].length() == 0) && MapCore.coreKey(spec.get(i)[0])) bad = true;
                        if (bad) {
                            loadMapBodyRound(true, 0);
                            return;
                        }
                        for (int i = 0; i < spec.size(); i++) if (got[i] != null && got[i].length() > 0) map.addBusRes(spec.get(i)[0], got[i]);
                        loadMapBodyRound(true, 1);
                    }
                });
            }
        });
    }

    private static String[] fetchAll(final List<String[]> need, final int firstMs, final int retryMs) {
        final String[] got = new String[need.size()];
        Thread[] ts = new Thread[need.size()];
        for (int i = 0; i < need.size(); i++) {
            final int k = i;
            ts[i] = new Thread(new Runnable() {
                @Override
                public void run() {
                    NetPost.Res r = MapCore.busGet(need.get(k)[0], need.get(k)[1], firstMs, retryMs);
                    got[k] = r != null && r.status == 200 && r.body != null ? r.body : "";
                }
            });
            ts[i].start();
        }
        for (Thread t : ts) {
            try {
                t.join(12000);
            } catch (InterruptedException e) {
                break;
            }
        }
        return got;
    }

    private final Runnable busTick = new Runnable() {
        @Override
        public void run() {
            busTicking = false;
            if (!busShowing() || !appFront) {
                if (busRefreshing) map.restoreArrivals();
                busRefreshing = false;
                return;
            }
            if (busRefreshing && System.currentTimeMillis() - busRefAt < 20000L) {
                startBusTick();
                return;
            }
            busLocCheck();
            startBusTick();
        }
    };

    private void startBusTick() {
        if (!busTicking) {
            busTicking = true;
            main.postDelayed(busTick, BUS_POLL_MS);
        }
        startBusArrTick();
    }

    private void busLocCheck() {
        if (!busShowing()) return;
        if (System.currentTimeMillis() - busAt > ShellCore.BUS_FRESH_MS) {
            busRefresh();
            return;
        }
        if (!hasLocPerm()) return;
        locate(true, new LocCb() {
            @Override
            public void fix(Location l) {
                if (!busShowing()) return;
                if (farLL(map.busLL, l.getLatitude(), l.getLongitude(), BUS_MOVE_DEG)) busMove(l.getLatitude(), l.getLongitude());
            }

            @Override
            public void fail(boolean noperm) {
            }
        });
    }

    private void busResume() {
        if (!busShowing()) return;
        busLocCheck();
        startBusTick();
        busStaleKick();
    }

    /** 다른 탭에 갔다 돌아왔다: 화면을 그대로 두고 시간만 줄인다(5분). 받아 둔 정류장이 없으면 false. */
    private boolean busReturnQuiet() {
        if (!busShowing() || map.stopCount() == 0 || map.speculativeNeed().isEmpty()) return false;
        busLocCheck();
        busHold();
        startBusTick();
        busStaleKick();
        return true;
    }

    private final Runnable busArrTick = new Runnable() {
        @Override
        public void run() {
            busArrTicking = false;
            if (!busShowing() || !appFront) return;
            busArrCheck();
            startBusArrTick();
        }
    };

    private void startBusArrTick() {
        if (!busArrTicking) {
            busArrTicking = true;
            main.postDelayed(busArrTick, BUS_ARR_BEAT_MS);
        }
    }

    private void busArrCheck() {
        if (!busShowing() || busRefreshing || busHeld()) return;
        long now = System.currentTimeMillis();
        if (busFailAt > 0L && now - busFailAt >= BUS_ARR_RETRY_MS) {
            busRefresh();
            return;
        }
        if (body.arrStale() && now - busAt >= BUS_ARR_RETRY_MS) {
            busRefresh();
            return;
        }
        float r = body.minArrRemainSec();
        if (r == Float.MAX_VALUE) return;
        if (now - busAt >= (r <= 120f ? BUS_ARR_NEAR_MS : r <= 300f ? BUS_ARR_MID_MS : BUS_ARR_FAR_MS)) busRefresh();
    }

    private void busStaleKick() {
        if (busShowing() && !busRefreshing && !busHeld() && System.currentTimeMillis() - busAt >= BUS_RESUME_MS) busRefresh();
    }

    private void busHold() {
        busHoldAt = busAt > 0L ? busAt : -1L;
    }

    private boolean busHeld() {
        return busHoldAt > 0L && busAt == busHoldAt && System.currentTimeMillis() - busAt < BUS_HOLD_MS;
    }

    private boolean busRestoreHeld() {
        if (busAt <= 0L || System.currentTimeMillis() - busAt >= BUS_HOLD_MS || !map.restoreBusKeep()) return false;
        if (map.stopCount() == 0 || map.speculativeNeed().isEmpty()) {
            map.forgetBus();
            return false;
        }
        busHold();
        busLocCheck();
        startBusTick();
        return true;
    }

    // ═════════════ 홈에서 미리 준비(길동무 warmBusStructure) ═════════════
    private String warmCell = "";
    private long warmStructAt;

    private void warmStructure(final double la, final double lo) {
        final MapCore w = new MapCore(store);
        w.modeOverride = "bus";
        w.setBusLoc(la, lo);
        final String cell = w.stopsCell();
        long now = System.currentTimeMillis();
        if (cell.length() == 0 || cell.equals(warmCell) && now - warmStructAt < 600000L) return;
        warmCell = cell;
        warmStructAt = now;
        if (cell.equals(store.get("bsk_cell", "")) && !w.speculativeNeed().isEmpty()) return;
        preconnectBus();
        final String theme = ShellCore.theme(store), skKey = ShellCore.busSkelKey(store);
        bg("kids-busstruct", new Runnable() {
            @Override
            public void run() {
                final List<String[]> arrNeed = new ArrayList<String[]>();
                boolean bad = false;
                for (int round = 0; round < MapCore.BUS_ROUNDS; round++) {
                    NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", w.bodyRequest(ShellCore.CAP, theme), 12000);
                    if (r.status != 200 || r.body == null || r.body.length() == 0) {
                        bad = true;
                        break;
                    }
                    w.onScreen(r.body);
                    if (w.busNeed.isEmpty()) break;
                    List<String[]> need = new ArrayList<String[]>(w.busNeed);
                    String[] got = fetchAll(need, 5000, 4000);
                    for (int i = 0; i < need.size(); i++) {
                        if (got[i] == null || got[i].length() == 0) {
                            if (MapCore.coreKey(need.get(i)[0])) bad = true;
                        } else {
                            w.addBusRes(need.get(i)[0], got[i]);
                            arrNeed.add(need.get(i));
                        }
                    }
                    w.busNeed.clear();
                    if (bad) break;
                }
                if (w.stopCount() == 0) return;
                final boolean okAll = !bad;
                NetPost.Res sr = NetPost.post(ShellCore.BASE + "/screen/map", w.bodyRequest(ShellCore.CAP, theme, true), 8000);
                final String txt = sr.status == 200 && sr.body != null ? sr.body : "";
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        w.saveStopsCache();
                        if (okAll && !arrNeed.isEmpty()) w.rememberNeed(arrNeed);
                        if (txt.length() == 0) return;
                        store.put("bsk_cell", cell);
                        cachePut(skKey, txt);
                    }
                });
            }
        });
    }

    // ═════════════ 화면 글 올리기 · 보관(길동무 present · 화면 캐시) ═════════════
    private final LinkedHashMap<String, ScreenCore.Screen> parsed = new LinkedHashMap<String, ScreenCore.Screen>(16, 0.75f, true);
    private final HashMap<String, String> mem = new HashMap<String, String>();
    private final HashMap<String, Long> memAt = new HashMap<String, Long>();
    private final ExecutorService io = Executors.newSingleThreadExecutor(new ThreadFactory() {
        @Override
        public Thread newThread(Runnable r) {
            Thread t = new Thread(r, "kids-busio");
            t.setDaemon(true);
            return t;
        }
    });

    private ScreenCore.Screen parse(String json) throws Exception {
        synchronized (parsed) {
            ScreenCore.Screen s = parsed.get(json);
            if (s != null) return s;
        }
        ScreenCore.Screen s = ScreenCore.load(SvHost.strip(json));
        synchronized (parsed) {
            parsed.put(json, s);
            while (parsed.size() > 8) parsed.remove(parsed.keySet().iterator().next());
        }
        return s;
    }

    private void warm(String json) {
        if (json == null || json.length() < 5 || json.length() > 600000) return;
        try {
            parse(json);
        } catch (Throwable ignored) {
            // 올릴 때 다시 본다
        }
    }

    private boolean hasContent() {
        return !skel && shownJson.length() > 0 && body.itemCount() > 0;
    }

    private String cacheGet(String key) {
        String c = mem.get(key);
        Long at = memAt.get(key);
        if (c == null || at == null) return null;
        long ttl = ShellCore.diskTtl(key);
        if (ttl <= 0L || System.currentTimeMillis() - at > ttl) return null;
        return c;
    }

    private boolean showCached() {
        String key = ShellCore.cacheKey(ShellCore.S_MAPB, store), c = cacheGet(key);
        if (c == null) return false;
        return showOld(key, c);
    }

    private boolean showOld(String key, String c) {
        try {
            Long at = memAt.get(key);
            body.setSourceAge(at == null ? 0L : System.currentTimeMillis() - at);
            body.setScreen(parse(c), false);
            shownJson = c;
            skel = false;
            map.onScreen(c);                                          // 눌림에 필요한 상태(정류장 목록 · 노선)를 함께 되살린다
            map.busNeed.clear();
            return true;
        } catch (Throwable e) {
            return false;
        }
    }

    private void showSkeleton() {
        try {
            if (MapCore.VW_NEAR.equals(map.busView())) {
                String cell = map.stopsCell();
                if (cell.length() > 0) {
                    String best = null;
                    for (String k : mem.keySet()) {
                        if (!k.startsWith(ShellCore.S_MAPB + "|bus|") || !k.contains("|near|") || cacheGet(k) == null) continue;
                        if (MapCore.cellsNear(k.substring(k.lastIndexOf('|') + 1), cell, 3) && (best == null || memAt.get(k) > memAt.get(best))) best = k;
                    }
                    if (best != null) {
                        body.setSourceAge(System.currentTimeMillis() - memAt.get(best));
                        body.setScreen(parse(mem.get(best)), false);
                        shownJson = "";
                        skel = true;
                        return;
                    }
                    String sk = MapCore.cellsNear(cell, store.get("bsk_cell", ""), 3) ? cacheGet(ShellCore.busSkelKey(store)) : null;
                    if (sk != null) {
                        body.setSourceAge(0L);
                        body.setScreen(parse(sk), false);
                        shownJson = "";
                        skel = true;
                        return;
                    }
                }
            }
            body.setScreen(ScreenCore.load(ShellCore.skeletonScreen(ShellCore.S_MAPB)), false);
        } catch (Throwable e) {
            body.clearScreen();
        }
        shownJson = "";
        skel = true;
    }

    private void cachePut(final String key, final String json) {
        if (ShellCore.diskTtl(key) <= 0L || json.length() > 600000) return;
        final long at = System.currentTimeMillis();
        mem.put(key, json);
        memAt.put(key, at);
        final List<String> drop = new ArrayList<String>();
        while (mem.size() > 8) {                                       // 최근 것 여덟 개만
            String old = null;
            for (String k : mem.keySet()) if (old == null || memAt.get(k) < memAt.get(old)) old = k;
            mem.remove(old);
            memAt.remove(old);
            drop.add(old);
        }
        io.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    File dir = new File(ctx.getCacheDir(), "busv");
                    dir.mkdirs();
                    for (String k : drop) new File(dir, fileName(k)).delete();
                    FileOutputStream o = new FileOutputStream(new File(dir, fileName(key)));
                    try {
                        o.write((key + "\n" + json).getBytes("UTF-8"));
                    } finally {
                        o.close();
                    }
                } catch (Throwable ignored) {
                    // 보관 실패는 다음에 새로 받으면 된다
                }
            }
        });
    }

    private static String fileName(String key) {
        return Integer.toHexString(key.hashCode()) + "_" + key.length();
    }

    private void loadCache() {
        io.execute(new Runnable() {
            @Override
            public void run() {
                File[] fs = new File(ctx.getCacheDir(), "busv").listFiles();
                for (int i = 0; fs != null && i < fs.length && i < 12; i++) {
                    try {
                        byte[] b = new byte[(int) Math.min(700000L, fs[i].length())];
                        FileInputStream in = new FileInputStream(fs[i]);
                        int n = 0;
                        try {
                            for (int r; n < b.length && (r = in.read(b, n, b.length - n)) > 0; ) n += r;
                        } finally {
                            in.close();
                        }
                        String s = new String(b, 0, n, "UTF-8");
                        int nl = s.indexOf('\n');
                        if (nl <= 0) continue;
                        final String key = s.substring(0, nl), json = s.substring(nl + 1);
                        final long at = fs[i].lastModified();
                        main.post(new Runnable() {
                            @Override
                            public void run() {
                                if (mem.containsKey(key)) return;
                                mem.put(key, json);
                                memAt.put(key, at);
                                if (active && skel && key.equals(ShellCore.cacheKey(ShellCore.S_MAPB, store)) && cacheGet(key) != null) showOld(key, json);
                            }
                        });
                    } catch (Throwable ignored) {
                        // 못 읽는 보관본은 건너뛴다
                    }
                }
            }
        });
    }

    private void present(String json, boolean keep) {
        int[] rh = ShellCore.retryHint(json);
        if (rh != null) {                                              // 서버가 '지연' 안내를 줬다
            if (!(keep && hasContent())) {
                try {
                    body.setScreen(parse(json), false);
                    shownJson = "";
                    skel = false;
                } catch (Throwable e) {
                    showError();
                }
            }
            scheduleRetry(rh);
            return;
        }
        if (json == null || json.length() == 0) {
            if (!hasContent()) {
                showError();
                scheduleRetry(ShellCore.DEFAULT_RETRY);
            }
            return;
        }
        retryN = 0;
        if (keep && json.equals(shownJson)) return;
        try {
            ScreenCore.Screen sc = parse(json);
            if (!ShellCore.expectId(ShellCore.cacheKey(ShellCore.S_MAPB, store)).equals(sc.id)) return;
            body.setScreen(sc, keep && !skel);
            shownJson = json;
            skel = false;
            hideNote();
            if (map.busNeed.isEmpty()) cachePut(ShellCore.cacheKey(ShellCore.S_MAPB, store), json);
            if (!keep) fadeIn(body);
        } catch (Throwable e) {
            if (!hasContent()) showError();
        }
    }

    private void showError() {
        try {
            body.setScreen(ScreenCore.load(ShellCore.errorScreen("")), false);
            shownJson = "";
            skel = true;
            hideNote();
        } catch (Throwable ignored) {
            // 안내 화면을 못 만들면 보던 것을 둔다
        }
    }

    private void scheduleRetry(int[] delays) {
        if (retryN >= delays.length) return;
        final Object tok = new Object();
        retryTok = tok;
        final int n = retryN;
        main.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (retryTok != tok || !showing() || !appFront) return;
                retryN = n + 1;
                loadMapBody(true);
            }
        }, delays[n] * 1000L);
    }

    private void fadeIn(View v) {
        try {
            v.setAlpha(0.35f);
            v.animate().alpha(1f).setDuration(240L).setInterpolator(new android.view.animation.DecelerateInterpolator(1.4f)).start();
        } catch (Throwable t) {
            v.setAlpha(1f);
        }
    }

    // ═════════════ 눌림(길동무 mapAct) ═════════════
    private final class Listener implements ScreenView.Listener {
        private final boolean br;

        Listener(boolean br) {
            this.br = br;
        }

        @Override
        public void onAction(ScreenCore.Act a) {
            if (a == null) return;
            if (br) {
                if ("call".equals(a.a)) brSheetAct(a.v);
                return;
            }
            if ("open".equals(a.a)) {                                 // 정류장 위치 보기(외부 지도)
                openLink(a.url);
                return;
            }
            if ("call".equals(a.a)) act(a.v);
        }

        @Override
        public void onSet(ScreenCore.Act a, boolean on) {
        }

        @Override
        public void onSearch(ScreenCore.Act a, String q) {
        }

        @Override
        public void onInputFocus(boolean on) {
        }

        @Override
        public void onFirstDraw() {
        }

        @Override
        public void onText(String key, String value, String kind) {
        }

        @Override
        public void onContentH(float dp) {
        }
    }

    private void openLink(String url) {
        if (url == null || !url.startsWith("https://")) return;
        try {
            ctx.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Throwable t) {
            // 열 앱이 없다
        }
    }

    private void act(String v) {
        if (ShellCore.RETRY_ACT.equals(v)) {
            resetRetry();
            showSkeleton();
            if (map.busLL == null) seedMapLoc();
            else loadMapBodyFast(false);
            return;
        }
        switch (map.act(v, new HashMap<String, String>())) {
            case MapCore.R_BUS_LOC:
                locate(true, new LocCb() {
                    @Override
                    public void fix(Location l) {
                        map.setBusLocFresh(l.getLatitude(), l.getLongitude());
                        loadMapBody(true);
                    }

                    @Override
                    public void fail(boolean noperm) {
                        if (map.busLL != null) loadMapBody(true);
                    }
                });
                break;
            case MapCore.R_BUS_VIEW:                                  // 주변 ↔ 즐겨찾기
                resetRetry();
                boolean shown = showCached();
                if (!shown) showSkeleton();
                if (shown && showing() && System.currentTimeMillis() - busAt > ShellCore.BUS_FRESH_MS) busRefresh();
                else loadMapBodyFast(shown);
                break;
            case MapCore.R_BUS_REF:
                busRetryN = 0;
                if (map.takeRefLoc() && hasLocPerm()) {
                    locate(true, new LocCb() {
                        @Override
                        public void fix(Location l) {
                            if (farLL(map.busLL, l.getLatitude(), l.getLongitude(), BUS_MOVE_DEG)) map.setBusLoc(l.getLatitude(), l.getLongitude());
                            loadMapBody(true);
                        }

                        @Override
                        public void fail(boolean noperm) {
                            loadMapBody(true);
                        }
                    });
                } else {
                    loadMapBody(true);
                }
                break;
            case MapCore.R_BUS_SEL:
                map.toast = "";                                       // 길동무는 아래 알림 글을 띄우지 않는다(s216)
                loadMapBody(true);
                break;
            case MapCore.R_ALIAS:
                openAliasDialog();
                break;
            case MapCore.R_BR_OPEN:
                openBusRoute();
                break;
            default:
                break;
        }
    }

    private void reorderNear(String[] keys, int[] perm) {
        if (!"bus".equals(map.mode()) || !MapCore.VW_NEAR.equals(map.busView()) || !map.reorderNear(keys, perm)) return;
        loadMapBody(true);
    }

    private void openAliasDialog() {
        closeSheet();
        final String key = map.aliasKey, cur = map.aliasCur;
        final int[] pal = ShellCore.palette(ShellCore.theme(store));
        final Dialog dlg = new Dialog(ctx, android.R.style.Theme_Material_Light_Dialog_NoActionBar);
        LinearLayout v = new LinearLayout(ctx);
        v.setOrientation(LinearLayout.VERTICAL);
        int pd = Math.round(18 * dpr);
        v.setPadding(pd, Math.round(20 * dpr), pd, pd);
        GradientDrawable g = new GradientDrawable();
        g.setColor(pal[ScreenView.R_CARD]);
        g.setCornerRadius(16 * dpr);
        g.setStroke(Math.max(1, Math.round(dpr)), pal[ScreenView.R_BORDER]);
        v.setBackground(g);
        TextView t1 = new TextView(ctx);
        t1.setText("정류장 이름 설정");
        t1.setTextSize(15);
        t1.setTypeface(KidsBridge.face(true));
        t1.setTextColor(pal[ScreenView.R_TEXT]);
        TextView t2 = new TextView(ctx);
        t2.setText(map.aliasName);
        t2.setTextSize(12);
        t2.setTextColor(pal[ScreenView.R_SUB]);
        t2.setPadding(0, Math.round(4 * dpr), 0, Math.round(12 * dpr));
        final EditText ed = new EditText(ctx);
        ed.setText(cur);
        ed.setSelection(ed.getText().length());
        ed.setHint("예: 출근, 퇴근, 친구집");
        ed.setSingleLine(true);
        ed.setTextSize(14);
        ed.setFilters(new InputFilter[] {new InputFilter.LengthFilter(10)});
        ed.setTextColor(pal[ScreenView.R_TEXT]);
        ed.setHintTextColor(pal[ScreenView.R_SUB]);
        GradientDrawable eb = new GradientDrawable();
        eb.setColor(pal[ScreenView.R_BG]);
        eb.setCornerRadius(10 * dpr);
        eb.setStroke(Math.max(1, Math.round(dpr)), pal[ScreenView.R_BORDER2]);
        ed.setBackground(eb);
        int ip = Math.round(11 * dpr);
        ed.setPadding(ip, ip, ip, ip);
        LinearLayout row = new LinearLayout(ctx);
        row.setPadding(0, Math.round(14 * dpr), 0, 0);
        if (cur.length() > 0) row.addView(aliasBtn("삭제", 0xFFFF5B5B, 0, pal, 1f, new Runnable() {
            @Override
            public void run() {
                map.setAlias(key, "");
                dlg.dismiss();
                loadMapBody(true);
            }
        }));
        row.addView(aliasBtn("취소", pal[ScreenView.R_SUB], 0, pal, 1f, new Runnable() {
            @Override
            public void run() {
                dlg.dismiss();
            }
        }));
        row.addView(aliasBtn("저장", 0xFF121214, pal[ScreenView.R_GOLD], pal, 2f, new Runnable() {
            @Override
            public void run() {
                map.setAlias(key, String.valueOf(ed.getText()));
                dlg.dismiss();
                loadMapBody(true);
            }
        }));
        v.addView(t1);
        v.addView(t2);
        v.addView(ed);
        v.addView(row);
        dlg.setContentView(v);
        try {
            Window w = dlg.getWindow();
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setLayout(Math.round(Math.min(340 * dpr, ctx.getResources().getDisplayMetrics().widthPixels - 48 * dpr)), ViewGroup.LayoutParams.WRAP_CONTENT);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
            dlg.show();
        } catch (Throwable t) {
            // 창을 못 열면 그대로
        }
    }

    private TextView aliasBtn(String label, int fg, int fill, int[] pal, float weight, final Runnable on) {
        TextView b = new TextView(ctx);
        b.setText(label);
        b.setTextSize(13);
        b.setTypeface(KidsBridge.face(true));
        b.setTextColor(fg);
        b.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(10 * dpr);
        if (fill != 0) {
            g.setColor(fill);
        } else {
            g.setColor(0);
            g.setStroke(Math.max(1, Math.round(dpr)), pal[ScreenView.R_BORDER2]);
        }
        b.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, Math.round(44 * dpr), weight);
        lp.rightMargin = Math.round(8 * dpr);
        b.setLayoutParams(lp);
        b.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View x) {
                on.run();
            }
        });
        return b;
    }

    // ═════════════ 노선 상세(길동무 openBusRoute · brRound · brFetchOne) ═════════════
    private Dialog sheet;
    private ScreenView sheetView;
    private volatile int brGen, brReq;
    private boolean brShown, brBusy, brTicking;
    private long brAt, brBusyAt, brPfAt;
    private int brRetryN;
    private final HashSet<String> brFlight = new HashSet<String>();
    private String brCached = "", brPfSig = "", brJson = "";

    private boolean brAlive(int gen) {
        return gen == brGen && sheet != null && sheet.isShowing();
    }

    private boolean brShowing() {
        return appFront && brAlive(brGen);
    }

    private void brStop() {
        main.removeCallbacks(brTick);
        brTicking = false;
        brBusy = false;
        brGen++;
    }

    private final Runnable brTick = new Runnable() {
        @Override
        public void run() {
            brTicking = false;
            if (!brShowing()) return;
            if (brBusy && System.currentTimeMillis() - brBusyAt < 20000L) {
                brArm();
                return;
            }
            if (System.currentTimeMillis() - brAt >= BR_POLL_MS) brPoll();
            else brRound(brGen, false);                               // 1분이 안 됐으면 받은 위치를 지난 시간만큼 옮겨 그리기만
            brArm();
        }
    };

    private void brArm() {
        if (!brTicking && brShowing()) {
            brTicking = true;
            main.postDelayed(brTick, BR_TICK_MS);
        }
    }

    private void brResume() {
        if (!brShowing()) return;
        if (System.currentTimeMillis() - brAt > BR_POLL_MS) brPoll();
        else brRound(brGen, false);
        brArm();
    }

    private void brPoll() {
        map.dropPositions();
        brBusy = true;
        brBusyAt = System.currentTimeMillis();
        brAt = brBusyAt;
        brFlight.remove("gp");
        brFlight.remove("tp");
        brRound(brGen, true);
    }

    /** 패밀리에는 출발 · 도착 고르기가 없다 — 서버에 np:1 을 알리고, 모르는 서버여도 선택 글과 아래 바를 뺀다. */
    private static String noPickRequest(String json) {
        return json.replaceFirst("\"br\":\\{", "\"br\":{\"np\":1,");
    }

    private static String noPick(String json) {
        try {
            JSONObject root = new JSONObject(json);
            JSONArray rows = root.optJSONArray("body");
            for (int i = 0; rows != null && i < rows.length(); i++) {
                JSONObject o = rows.optJSONObject(i);
                if (o != null && "brs".equals(o.optString("t", ""))) {
                    o.remove("lab");
                    o.remove("ps");
                }
            }
            root.put("foot", new JSONArray());
            return root.toString();
        } catch (Throwable t) {
            return json;
        }
    }

    private String[] brCacheGet(String rid) {
        try {
            String raw = store.get("brc_" + rid, "");
            if (raw.length() == 0) return null;
            JSONObject o = new JSONObject(raw);
            JSONArray s = o.optJSONArray("s");
            if (s == null || System.currentTimeMillis() - o.optLong("t", 0L) > BR_CACHE_MS) return null;
            return new String[] {s.toString(), o.optString("v", ""), o.optString("c", "")};
        } catch (Throwable e) {
            return null;
        }
    }

    private void brCachePut(MapCore m) {
        String rid = m.brRid;
        if (m.brStnJson.length() == 0 || m.brStnJson.length() > 120000 || rid.length() == 0 || rid.length() > 40) return;
        String key = "brc_" + rid;
        String val = "{\"t\":" + System.currentTimeMillis() + ",\"v\":" + JSONObject.quote(m.brVia) + ",\"c\":" + JSONObject.quote(m.brCc) + ",\"s\":" + m.brStnJson + "}";
        String idx = store.get("brc_idx", "");
        List<String> ids = new ArrayList<String>(java.util.Arrays.asList(idx.length() == 0 ? new String[0] : idx.split(",")));
        ids.remove(rid);
        ids.add(rid);
        while (ids.size() > 12) store.put("brc_" + ids.remove(0), "");
        store.put(key, val);
        store.put("brc_idx", android.text.TextUtils.join(",", ids));
    }

    private void brPrefetch() {
        if (map.routeCount(0) == 0) return;
        String sig = map.busView() + "|" + map.rtsSig();
        long now = System.currentTimeMillis();
        if (sig.equals(brPfSig) && now - brPfAt < 600000L) return;
        brPfSig = sig;
        brPfAt = now;
        final List<MapCore> jobs = new ArrayList<MapCore>();
        for (int ri = 0, n = Math.min(6, map.routeCount(0)); ri < n; ri++) {
            MapCore m = map.routeClone(0, ri);
            if (m != null && brCacheGet(m.brRid) == null) jobs.add(m);
        }
        if (jobs.isEmpty()) return;
        final String th = ShellCore.theme(store);
        bg("kids-brpf", new Runnable() {
            @Override
            public void run() {
                for (final MapCore m : jobs) {
                    try {
                        for (int round = 0; round < 3 && m.brStnJson.length() == 0; round++) {
                            NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", noPickRequest(m.brRequest(ShellCore.CAP, th)), 8000);
                            if (r.status != 200) break;
                            m.onBr(r.body);
                            if (m.brStnJson.length() > 0) break;
                            boolean any = false;
                            for (String[] nd : new ArrayList<String[]>(m.brNeed)) {
                                if (!nd[0].endsWith("s")) continue;
                                NetPost.Res g = MapCore.busGet(nd[0], nd[1], 9000, 4000);
                                m.addBrRes(nd[0], g != null && g.status == 200 && g.body != null ? g.body : "");
                                any = true;
                            }
                            if (!any) break;
                        }
                    } catch (Throwable ignored) {
                        // 미리 받기는 덤
                    }
                    if (m.brStnJson.length() > 0) main.post(new Runnable() {
                        @Override
                        public void run() {
                            brCachePut(m);
                        }
                    });
                }
            }
        });
    }

    private void openBusRoute() {
        closeSheet();
        brShown = false;
        brJson = "";
        final ScreenView sv = new ScreenView(ctx);
        sv.setDpr(dpr);
        int[] pal = ShellCore.palette(ShellCore.theme(store));
        sv.setPalette(pal);
        sv.setListener(new Listener(true));
        sv.setParentIntercept(true);
        final Dialog d = new Dialog(ctx, android.R.style.Theme_Material_Light_Dialog_NoActionBar);
        d.setContentView(sv);
        try {
            Window w = d.getWindow();
            w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
            w.setGravity(Gravity.BOTTOM);
            w.setBackgroundDrawable(new ColorDrawable(pal[ScreenView.R_BG]));
            w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            w.setWindowAnimations(android.R.style.Animation_InputMethod);
            d.setOnDismissListener(new DialogInterface.OnDismissListener() {
                @Override
                public void onDismiss(DialogInterface x) {
                    if (sheet == d) {
                        sheet = null;
                        sheetView = null;
                        brStop();
                    }
                }
            });
            d.show();
        } catch (Throwable t) {
            return;
        }
        sheet = d;
        sheetView = sv;
        fadeIn(sv);
        final int gen = ++brGen;
        double[] seed = liveLL();
        if (seed == null) seed = map.busLL;
        if (seed != null) map.setRouteMe(seed[0], seed[1]);
        String[] c = brCacheGet(map.brRid);
        if (c != null) map.useCachedStations(c[0], c[1], c[2]);
        brBusy = true;
        brBusyAt = System.currentTimeMillis();
        brAt = brBusyAt;
        brFlight.clear();
        brCached = "";
        brRetryN = 0;
        brRound(gen, false);
        brArm();
    }

    private void brRound(final int gen, final boolean poll) {
        final int my = ++brReq;
        final String json = noPickRequest(map.brRequest(ShellCore.CAP, ShellCore.theme(store)));
        bg("kids-brr", new Runnable() {
            @Override
            public void run() {
                NetPost.Res r = NetPost.post(ShellCore.BASE + "/screen/map", json, 8000);
                final String txt = r.status == 200 && r.body != null ? r.body : "";
                final String draw = txt.length() == 0 ? "" : noPick(txt);
                warm(draw);
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        if (!brAlive(gen)) return;
                        if (txt.length() == 0) {
                            if (my == brReq && brFlight.isEmpty()) brBusy = false;
                            if (!brShown && brRetryN < 3) {                        // 처음 한 번 못 받았다고 빈 시트로 두지 않는다
                                long wait = brRetryN == 0 ? 400L : brRetryN == 1 ? 1200L : 2500L;
                                brRetryN++;
                                main.postDelayed(new Runnable() {
                                    @Override
                                    public void run() {
                                        if (brAlive(gen) && !brShown) {
                                            brBusy = true;
                                            brRound(gen, false);
                                        }
                                    }
                                }, wait);
                            }
                            return;
                        }
                        brRetryN = 0;
                        if (my != brReq) return;
                        map.onBr(txt);
                        final List<String[]> need = new ArrayList<String[]>(map.brNeed);
                        map.brNeed.clear();
                        if (!(poll && !need.isEmpty())) {
                            if (!draw.equals(brJson)) {
                                try {
                                    sheetView.setScreen(parse(draw), brShown);
                                    brJson = draw;
                                } catch (Throwable ignored) {
                                    // 못 읽는 글 — 보던 것을 둔다
                                }
                            }
                            brShown = true;
                        }
                        for (String[] nd : need) if (brFlight.add(nd[0])) brFetchOne(gen, nd[0], nd[1], poll);
                        if (need.isEmpty() && brFlight.isEmpty()) {
                            brBusy = false;
                            if (!map.brRid.equals(brCached) && map.brStnJson.length() > 0) {
                                brCached = map.brRid;
                                brCachePut(map);
                            }
                        }
                    }
                });
            }
        });
    }

    private void brFetchOne(final int gen, final String k, final String url, final boolean poll) {
        bg("kids-brf", new Runnable() {
            @Override
            public void run() {
                String u = MapCore.busFetchUrl(url), got = "";
                boolean pos = k.endsWith("p");
                for (int a = 0; a < (pos ? 5 : 4) && u.length() > 0 && got.length() == 0; a++) {
                    if (a > 0) {
                        try {
                            Thread.sleep(pos ? 800 : 500L * a);
                        } catch (InterruptedException e) {
                            break;
                        }
                    }
                    if (gen != brGen) return;
                    long t0 = System.currentTimeMillis();
                    NetPost.Res r = MapCore.busGet(k, url, pos ? 6000 : (a == 0 ? 9000 : 6000), 4000);
                    got = r != null && r.status == 200 && r.body != null ? r.body : "";
                    if (got.length() == 0 && !pos && System.currentTimeMillis() - t0 > 7000L) break;
                }
                final String res = got;
                main.post(new Runnable() {
                    @Override
                    public void run() {
                        brFlight.remove(k);
                        if (!brAlive(gen)) return;
                        if (poll && res.length() == 0) {
                            if (brFlight.isEmpty()) brBusy = false;
                            return;
                        }
                        map.addBrRes(k, res);
                        brRound(gen, poll);
                    }
                });
            }
        });
    }

    private void brSheetAct(String v) {
        switch (map.brAct(v)) {
            case MapCore.R_BR_CLOSE:
                closeSheet();
                break;
            case MapCore.R_BR_REFRESH:
                brBusy = true;
                brBusyAt = System.currentTimeMillis();
                brAt = brBusyAt;
                brFlight.clear();
                brRound(brGen, false);
                break;
            default:                                                   // 정류장 줄 고르기는 패밀리에 없다
                break;
        }
    }

    // ═════════════ 기기 저장 ═════════════
    /** 길동무 ShellCore.Store 를 패밀리 설정 파일(kids_busmap)에. 빈 글은 지움. 예전 패밀리 열쇠(fav · al · ord)는 한 번 옮긴다. */
    private static final class PrefStore implements ShellCore.Store {
        private final SharedPreferences sp;

        PrefStore(Context c) {
            sp = c.getSharedPreferences("kids_busmap", Context.MODE_PRIVATE);
            SharedPreferences.Editor e = sp.edit();
            move(e, "fav", MapCore.K_BUSFAV);
            move(e, "al", MapCore.K_BUSAL);
            move(e, "ord", MapCore.K_BUSORD);
            e.apply();
        }

        private void move(SharedPreferences.Editor e, String from, String to) {
            String v = sp.getString(from, null);
            if (v == null) return;
            if (!sp.contains(to)) e.putString(to, v);
            e.remove(from);
        }

        @Override
        public String get(String k, String d) {
            return sp.getString(k, d);
        }

        @Override
        public void put(String k, String v) {
            if (v == null || v.length() == 0) sp.edit().remove(k).apply();
            else sp.edit().putString(k, v).apply();
        }
    }
}
