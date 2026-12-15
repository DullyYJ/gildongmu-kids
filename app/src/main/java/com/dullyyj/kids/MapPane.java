package com.dullyyj.kids;

import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.drawable.ColorDrawable;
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
import android.widget.Toast;

import com.dullyyj.subway.MetroMapData;
import com.dullyyj.subway.MetroMapView;
import com.dullyyj.subway.PlayCore;
import com.dullyyj.subway.PlayView;
import com.dullyyj.subway.ScreenCore;
import com.dullyyj.subway.ScreenView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 노선도 탭 — 길동무처럼 🚌 버스 / 🚇 지하철 두 가지.
 * 지하철: 길동무와 같은 머리(검색·호선 칩) · 수도권 노선도, 역을 누르면 바로 시간표가 올라온다(출발·도착 단추 없음).
 * 버스: 길동무 서버가 내려 주는 지도 + 정류장 카드(주변 정류장 · 도착 정보)를 그대로 그린다.
 * 서버가 내려 주는 화면을 그리기만 한다.
 */
final class MapPane extends LinearLayout {
    private interface Done {
        void run(String find, String near);
    }

    private final Context ctx;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final float dpr;
    private final FrameLayout headBox;
    private final ScreenView head;
    private final FrameLayout holder;
    private final TextView note;
    private MetroMapView metro;
    private MetroMapData data;
    private boolean dataLoading = false, headLoaded = false, metroReady = false, headWarmed = false;
    private String theme = "pastel", flt = "ALL", stn = "";
    private int headSeq = 0;
    private Dialog sheet;
    private TtSheet tt;
    private final HashMap<Integer, ArrayList<String[]>> rts = new HashMap<Integer, ArrayList<String[]>>();   // 정류장 번호 → 줄마다 [노선 id, 번호, 종류] (엔진 info.rts)
    private String mode = "bus";                                   // 길동무처럼 고른 쪽을 기억한다(저장값은 BusTab.map)
    private final BusTab tab;                                      // 🚌 버스 탭(길동무와 같은 흐름)
    private final View bus;                                        // 버스 쪽 통째(화면 + 정류장 지도)
private final LinkedHashMap<String, ScreenCore.Screen> headCache = new LinkedHashMap<String, ScreenCore.Screen>();
private int slideGen = 0;

    MapPane(Context c) {
        super(c);
        ctx = c;
        dpr = c.getResources().getDisplayMetrics().density;
        setOrientation(VERTICAL);
        headBox = new FrameLayout(c);
        head = SvHost.make(c, new SvHost.Cb() {
            @Override
            public void act(String kind, String v) {
                onHeadAct(kind, v);
            }
        }, new SvHost.Size() {
            @Override
            public void h(float dp) {
                int px = Math.max(1, Math.round(dp * dpr));
                ViewGroup.LayoutParams lp = headBox.getLayoutParams();
                if (lp != null && lp.height != px) {
                    lp.height = px;
                    headBox.setLayoutParams(lp);
                }
            }
        });
        headBox.addView(head, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        addView(headBox, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(44f * dpr)));
        holder = new FrameLayout(c);
        addView(holder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        note = new TextView(c);
        note.setTextSize(14f);
        note.setGravity(Gravity.CENTER);
        note.setText("지도를 불러오는 중이에요…");
        holder.addView(note, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        tab = new BusTab(c, new BusTab.Host() {
            @Override
            public boolean busVisible() {
                return "bus".equals(mode) && isShown() && getWindowVisibility() == View.VISIBLE;
            }
        });
        bus = tab.box;
        tab.body.setSwipeHost(new ScreenView.SwipeHost() {             // 길동무처럼 버스 → 지하철 좌우 밀기
            @Override
            public boolean onSwipe(ScreenView v, int dir) {
                if (dir == -1 && "bus".equals(mode)) setMode("subway");       // 옆으로 밀리는 그림은 setMode 가 그린다
                return true;
            }

            @Override
            public boolean canSwipe() {
                return "bus".equals(mode);
            }
        });
        mode = tab.map.mode();
        bus.setVisibility("bus".equals(mode) ? View.VISIBLE : View.GONE);
        holder.addView(bus, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if ("bus".equals(mode)) note.setVisibility(View.GONE);
        applyTheme();
    }

    /** 홈에서 미리 불러 둔다 — 지도 자료만 읽어 두고 화면은 보이지 않는다. */
void warm() {
if (data == null && !dataLoading) loadData();
tab.prewarm();
if (!headWarmed) {                       // 정류장·호선 칩 줄도 미리: 저장해 둔 지난 화면을 바로 얹고, 새 것은 뒤에서 받는다
headWarmed = true;
primeHead();
loadHead(null, null, null);
}
}

/** 노선도 탭이 한 번에 뜰 준비가 됐나 — 머리(칩 줄)가 있고, 지도 그림도 한 장 그려졌다(버스는 머리만). */
boolean ready() {
return headLoaded && ("bus".equals(mode) || metroReady);
}

/** 메모리 · 저장해 둔 머리 화면이 있으면 곧바로 얹는다(네트워크를 기다리지 않는다). */
private boolean primeHead() {
String hk = headKey();
ScreenCore.Screen hc = headCache.get(hk);
if (hc == null) {
try {
String raw = Core.store == null ? null : Core.store.get("kh." + hk, null);
if (raw != null && raw.length() > 0) {
hc = SvHost.parse(raw);
if (hc != null) headCache.put(hk, hc);
}
} catch (Throwable t) {
hc = null;
}
}
if (hc == null) return false;
head.setScreen(hc, true);
headLoaded = true;
return true;
}

void setTheme(String t) {
        String nt = "dark".equals(t) ? "dark" : "pastel";
        if (nt.equals(theme)) return;
        theme = nt;
        applyTheme();
        headLoaded = false;
        headWarmed = false;
        if (getVisibility() == View.VISIBLE) onShow();
        else warm();
    }

    private void applyTheme() {
        int[] p = SvHost.palette(theme);
        setBackgroundColor(p[0]);
        head.setPalette(p);
        tab.setTheme(theme);
        note.setTextColor(p[4]);
    }

    /** 다른 탭으로 가서 이 화면이 가려지거나 다시 보일 때. */
    @Override
    protected void onVisibilityChanged(View changed, int visibility) {
        super.onVisibilityChanged(changed, visibility);
        if (tab == null || !"bus".equals(mode)) return;
        if (visibility == View.VISIBLE) {
            if (isShown()) tab.shown();
        } else {
            tab.leave();
        }
    }

    /** 앱이 뒤로 가면 버스 받기를 멈추고, 앞으로 오면 길동무처럼 이어 간다. */
    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        super.onWindowVisibilityChanged(visibility);
        if (tab != null) tab.appFront(visibility == View.VISIBLE);
    }

    /** 노선도 탭이 보일 때마다 부른다 — 처음이면 자료와 머리 화면을 받아 온다. */
    void onShow() {
        if ("bus".equals(mode)) {
            if (!headLoaded) loadHead(null, null, null);
            tab.enter();
            return;
        }
        if (data == null && !dataLoading) loadData();
        if (!headLoaded) {
            primeHead();
            loadHead(null, null, null);
        }
    }

    /** 🚌 버스 / 🚇 지하철 바꾸기. */
    private String headKey() {
return ("bus".equals(mode) ? "b" : "s") + "|" + flt + "|" + theme;
}

/** 길동무처럼 버스 ↔ 지하철을 옆으로 밀며 바꾼다. 머리 화면과 버스 화면은 이전 것을 그대로 두었다가 곧바로 보여 주고, 새 자료는 뒤에서 조용히 받는다. */
private void setMode(String m) {
if (m.equals(mode)) return;
closeSheet();
final boolean b = "bus".equals(m);
View outV;
if (b) outV = (metro != null && metro.getVisibility() == View.VISIBLE) ? (View) metro : (View) note;
else outV = bus.getVisibility() == View.VISIBLE ? bus : (View) note;
mode = m;
if (!b) tab.switchedOut();
headBox.setVisibility(View.VISIBLE);
ScreenCore.Screen hc = headCache.get(headKey());
if (hc != null) {
head.setScreen(hc, true);
headLoaded = true;
} else {
headLoaded = false;
loadHead(null, null, null);
}
View inV;
if (b) {
note.setVisibility(View.GONE);
bus.setVisibility(View.VISIBLE);
tab.switchedIn();
inV = bus;
} else {
if (data == null) note.setText("지도를 불러오는 중이에요…");
inV = metro != null ? (View) metro : (View) note;
onShow();
}
slideTo(inV, outV, b ? 1 : -1);
}

private void slideTo(final View in, final View out, int dir) {
final int gen = ++slideGen;
final float w = Math.max(1f, (float) holder.getWidth());
android.view.animation.PathInterpolator ip = new android.view.animation.PathInterpolator(0.32f, 0.72f, 0f, 1f);
in.animate().cancel();
out.animate().cancel();
in.setVisibility(View.VISIBLE);
if (in == out) {
in.setTranslationX(0f);
return;
}
in.setTranslationX(dir * w);
        in.setLayerType(View.LAYER_TYPE_HARDWARE, null); // 밀리는 동안 두 화면을 한 장씩 그림으로 두어 매 프레임 다시 그리지 않는다(길동무 시트와 같은 방식)
        out.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        ui.postDelayed(new Runnable() {
            @Override
            public void run() {
                in.setLayerType(View.LAYER_TYPE_NONE, null);
                out.setLayerType(View.LAYER_TYPE_NONE, null);
            }
        }, 320L);
in.animate().translationX(0f).setDuration(260L).setInterpolator(ip).start();
out.animate().translationX(-dir * w).setDuration(260L).setInterpolator(ip).withEndAction(new Runnable() {
@Override
public void run() {
if (gen != slideGen) return;
out.setVisibility(out == metro ? View.INVISIBLE : View.GONE);
out.setTranslationX(0f);
}
}).start();
}

    void destroy() {
        closeSheet();
        tab.destroy();
        if (metro != null) metro.destroy();
    }

    // ───────── 노선도 그림 ─────────
    private void loadData() {
        dataLoading = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                MetroMapData d = null;
                try {
                    InputStream in = ctx.getAssets().open("metro_native.bin");
                    try {
                        d = MetroMapData.parse(in);
                    } finally {
                        in.close();
                    }
                } catch (Throwable t) {
                    d = null;
                }
                final MetroMapData fd = d;
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        dataLoading = false;
                        dataReady(fd);
                    }
                });
            }
        }, "kids-map").start();
    }

    private void dataReady(MetroMapData d) {
        if (d == null) {
            note.setText("지도를 불러오지 못했어요");
            return;
        }
        data = d;
        metro = new MetroMapView(ctx, d, dpr);
        metro.setListener(new MetroMapView.Listener() {
            @Override
            public void onStation(int op, float sx, float sy) {
                openTimetable(data.labelName(op));
            }

            @Override
            public void onGestureStart() {
                closeSheet();
            }

            @Override
            public void onEdgeSwipe(int dir) {
                if (dir == 1) setMode("bus");                          // 노선도 끝에서 더 밀면 버스로
            }

            @Override
            public void onReady() {
                metroReady = true;
            }

            @Override
            public void onError(String msg) {
                toast("노선도를 그리지 못했어요");
            }

            @Override
            public void onCentered(int op) {
                openTimetable(data.labelName(op));
            }
        });
        holder.addView(metro, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        metro.setFilter(flt);
        if ("bus".equals(mode)) metro.setVisibility(View.GONE);
        note.setVisibility("bus".equals(mode) ? View.GONE : View.GONE);
    }

    // ───────── 머리(검색·호선 칩) ─────────
    private String req(String part, String q, double[] gps) {
        JSONObject o = new JSONObject();
        try {
            JSONObject f = new JSONObject();
            f.put("part", part);
            f.put("mode", "bus".equals(mode) ? "bus" : "subway");
            f.put("reg", "seoul");
            f.put("flt", flt);
            f.put("th", theme);
            if (q != null && !q.isEmpty()) f.put("q", q);
            if (gps != null) {
                JSONArray g = new JSONArray();
                g.put(gps[0]);
                g.put(gps[1]);
                f.put("gps", g);
            }
            o.put("cap", Wire.CAP);
            o.put("f", f);
        } catch (Exception e) {
            // 빈 요청이 가면 서버가 거절한다
        }
        return o.toString();
    }

    private void loadHead(String q, double[] gps, final Done done) {
        final String body = req("h", q, gps);
        final int seq = ++headSeq;
final String hk = (q == null || q.isEmpty()) ? headKey() : "";
        Wire.EX.execute(new Runnable() {
            @Override
            public void run() {
                final String r = Wire.post("/screen/map", body, 8000);
                if (r == null) {
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            if (seq != headSeq || headLoaded) return;
                            ui.postDelayed(new Runnable() {
                                @Override
                                public void run() {
                                    if (!headLoaded && isShown()) loadHead(null, null, null);
                                }
                            }, 6000L);
                        }
                    });
                    return;
                }
                String f = "", n = "";
                try {
                    JSONObject info = new JSONObject(r).optJSONObject("info");
                    if (info != null) {
                        JSONObject fo = info.optJSONObject("find");
                        JSONObject no = info.optJSONObject("near");
                        if (fo != null) f = fo.optString("name", "");
                        if (no != null) n = no.optString("name", "");
                    }
                } catch (Exception e) {
                    f = "";
                    n = "";
                }
                final String ff = f, nn = n;
                final ScreenCore.Screen sc = SvHost.parse(SvHost.strip(r));
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        if (seq != headSeq) return;
                        if (sc != null) {
                            if (!hk.isEmpty()) {
headCache.put(hk, sc);
try {
if (Core.store != null) Core.store.put("kh." + hk, SvHost.strip(r));
} catch (Throwable t) {
// 저장 실패는 다음에 다시 받으면 된다
}
}
head.setScreen(sc, true);
                            headLoaded = true;
                        }
                        if (done != null) done.run(ff, nn);
                    }
                });
            }
        });
    }

    private void onHeadAct(String kind, String v) {
        if (v == null) return;
        if ("cat".equals(kind)) {
            if (v.startsWith("m:")) {
                setMode(v.substring(2));
                return;
            }
            if (v.startsWith("f:")) {
                flt = v.substring(2);
                if (metro != null) metro.setFilter(flt);
                loadHead(null, null, null);
            }
            return;
        }
        if (!"call".equals(kind)) return;
        if ("mp.find".equals(v)) {
            final String q = head.fields().get("mq");
            if (q == null || q.replaceAll("\\s+", "").length() < 2) return;
            loadHead(q, null, new Done() {
                @Override
                public void run(String find, String near) {
                    if (metro == null || find.isEmpty() || !metro.centerOn(find, 1.6f, true)) toast("'" + q.trim() + "' 역을 찾지 못했어요");
                }
            });
        } else if ("mp.loc".equals(v)) {
            Engine en = Core.engine;
            if (!en.hasFix()) {
                String why = en.noFixWhy();          // s543: 켜져 있으면 '찾는 중'
                toast(why.isEmpty() ? "내 위치를 찾고 있어요. 잠시 뒤 다시 눌러 주세요" : "내 위치를 아직 몰라요. " + why);
                return;
            }
            loadHead(null, en.where(), new Done() {
                @Override
                public void run(String find, String near) {
                    if (metro != null && !near.isEmpty() && metro.centerOn(near, 1.6f, true)) toast(near + " (가장 가까운 역)");
                    else toast("가까운 역을 지도에서 찾지 못했어요");
                }
            });
        }
    }

    // ───────── 역을 누르면 바로 시간표 ─────────
    private void openTimetable(String label) {
        String name = label == null ? "" : label.replaceAll("\\s+", "").trim();
        if (name.isEmpty()) return;
        closeSheet();
        stn = name;
        TtSheet t = new TtSheet(name);
        tt = t;
        t.show();
    }

    // 방금 연 역의 시간표 첫 화면 기억(길동무 ttCache 와 같다): 같은 역을 150초 안에 다시 누르면 기다림 없이 뜬다. 최대 6곳.
    private static final long TT_KEEP_MS = 150000L;
    private final LinkedHashMap<String, String> ttCache = new LinkedHashMap<String, String>();
    private final LinkedHashMap<String, Long> ttCacheAt = new LinkedHashMap<String, Long>();

    private String ttHit(String key) {
        String c = ttCache.get(key);
        Long at = ttCacheAt.get(key);
        return c != null && at != null && System.currentTimeMillis() - at < TT_KEEP_MS ? c : null;
    }

    private void ttPut(String key, String txt) {
        if (key == null || txt == null || txt.length() == 0 || txt.length() > 300000) return;
        ttCache.remove(key);
        ttCacheAt.remove(key);
        ttCache.put(key, txt);
        ttCacheAt.put(key, System.currentTimeMillis());
        while (ttCache.size() > 6) {
            String k = ttCache.keySet().iterator().next();
            ttCache.remove(k);
            ttCacheAt.remove(k);
        }
    }

    /** 시간표 시트: 길동무 서버(part "tt")가 화면을 채워 주고, 못 채운 노선·요일만 /next-train 으로 받아 다시 부탁한다. */
    private final class TtSheet {
        final String name;
        int gen = 0;
        String line = "", day = "", dk = "", state = "loading";
        final ArrayList<String> lines = new ArrayList<String>(), dks = new ArrayList<String>();
        final LinkedHashMap<String, String> res = new LinkedHashMap<String, String>();
        boolean need = false;
        String needLine = "", needDay = "", asked = "";
        ScreenView sv;
        Dialog d;
        View dv;

        TtSheet(String n) {
            name = n;
        }

        void show() {
            sv = SvHost.make(ctx, new SvHost.Cb() {
                @Override
                public void act(String kind, String v) {
                    if ("call".equals(kind)) onAct(v);
                }
            });
            int[] pal = SvHost.palette(theme);
            sv.setPalette(pal);
            sv.setParentIntercept(true);
            sv.setScrollHook(new Runnable() {
                @Override
                public void run() {
                    playScroll();
                }
            });
            ScreenCore.Screen loc = SvHost.parse(localLoading());       // 서버 답을 기다리는 동안 바로 보이는 제목 + 0→100% 막대
            if (loc != null) sv.setScreen(loc, false);
            FrameLayout box = new FrameLayout(ctx);
            box.addView(sv, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            pv = new PlayView(ctx, dpr);                                // 제목 오른쪽 빈 칸의 캐릭터 놀이터(길동무와 같다) — 만져지지 않는다
            box.addView(pv, new FrameLayout.LayoutParams(1, 1, Gravity.TOP | Gravity.LEFT));
            d = new Dialog(ctx, android.R.style.Theme_Material_Light_Dialog_NoActionBar);
            d.setContentView(box);
            int hpx = Math.round(ctx.getResources().getDisplayMetrics().heightPixels * 0.62f);
            try {
                Window w = d.getWindow();
                w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, hpx);
                w.setGravity(Gravity.BOTTOM);
                w.setBackgroundDrawable(new ColorDrawable(pal[0]));
                w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
                w.setWindowAnimations(0);
                dv = w.getDecorView();
                dv.setAlpha(0f);
                dv.setTranslationY(hpx * 0.35f);
                if (metro != null) metro.setCover(hpx);
                final Dialog me = d;
                d.setOnDismissListener(new DialogInterface.OnDismissListener() {
                    @Override
                    public void onDismiss(DialogInterface x) {
                        gen++;
                        if (pv != null) pv.end();
                        if (sheet == me) sheet = null;
                        if (tt == TtSheet.this) tt = null;
                        if (metro != null) metro.setCover(0f);
                    }
                });
                sheet = d;
                render();                                               // 창이 올라오는 그림보다 먼저 서버에 묻는다
                d.show();
                dv.animate().alpha(1f).translationY(0f).setDuration(340L).setInterpolator(new android.view.animation.PathInterpolator(0.32f, 0.72f, 0f, 1f)).start();
            } catch (Throwable t) {
                if (dv != null) {
                    dv.setAlpha(1f);
                    dv.setTranslationY(0f);
                }
                sheet = null;
                tt = null;
                return;
            }
            if (metro != null) metro.ensureVisible(name);
            playLater();
        }

        /** 서버가 답하기 전에 바로 그리는 화면: 제목줄(놀이터 칸 포함) + 불러오는 중 막대. 모양은 서버(map.js mapTimetableSheet)의 불러오는 화면과 같다. */
        String localLoading() {
            try {
                JSONObject bar = new JSONObject();
                bar.put("t", "bar");
                bar.put("pad", new JSONArray().put(16).put(36).put(16).put(12));
                bar.put("rw", 100);
                bar.put("mq", true);
                bar.put("title", name + " 시간표");
                JSONObject lb = new JSONObject();
                lb.put("t", "lbar");
                lb.put("ttl", "시간표를 불러오는 중이에요");
                lb.put("sub", "잠시만 기다려 주세요");
                lb.put("pad", new JSONArray().put(16).put(36).put(16).put(0));
                JSONObject o = new JSONObject();
                o.put("ok", true);
                o.put("v", 1);
                o.put("screen", "maptt");
                o.put("cover", "tab");
                o.put("head", new JSONArray().put(bar));
                o.put("body", new JSONArray().put(lb));
                o.put("rev", "local-tt");
                return o.toString();
            } catch (Exception e) {
                return "";
            }
        }

        // ── 놀이터(길동무 ShellActivity.playPlace 와 같다): 제목 오른쪽 빈 칸에 캐릭터들이 논다 ──
        PlayView pv;
        float playScrollY;

        void playLater() {
            Runnable r = new Runnable() {
                @Override
                public void run() {
                    playPlace();
                }
            };
            ui.post(r);
            ui.postDelayed(r, 90L);
            ui.postDelayed(r, 420L);                                    // 올라오는 그림이 끝난 뒤 한 번 더(칸 크기가 정해진 뒤)
        }

        void playPlace() {
            final PlayView v = pv;
            if (v == null || sv == null || d == null || !d.isShowing() || tt != TtSheet.this) return;
            try {
                float[] a = sv.playAnchor(ScreenCore.K_BAR);
                float w = sv.getWidth() / dpr;
                float[] h = a == null || w <= 0f ? null : PlayCore.ttHost(a[4], a[5], a[0], a[2], a[6]);
                if (h == null) {                                        // 빈 칸이 없으면 놀이터도 없다
                    v.end();
                    return;
                }
                FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) v.getLayoutParams();
                int wp = Math.round(h[2] * dpr), hp = Math.round(h[3] * dpr), lx = Math.round(h[0] * dpr), ty = Math.round(Math.max(0f, h[1]) * dpr);
                if (lp.width != wp || lp.height != hp || lp.leftMargin != lx || lp.topMargin != ty) {
                    lp.width = wp;
                    lp.height = hp;
                    lp.leftMargin = lx;
                    lp.topMargin = ty;
                    v.setLayoutParams(lp);
                }
                boolean reduce = false;
                try {
                    reduce = android.provider.Settings.Global.getFloat(ctx.getContentResolver(), android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
                } catch (Throwable ignored) {
                    reduce = false;
                }
                v.begin(wp, hp, "dark".equals(theme), reduce, v.snap());
                playScrollY = a[7] > 0f ? 1f : 0f;
                playScroll();
            } catch (Throwable t) {
                v.end();                                                // 장식일 뿐 — 실패해도 시간표는 그대로
            }
        }

        /** 머리줄이 글과 함께 올라가면 놀이터 그림도 같은 만큼 옮긴다. */
        void playScroll() {
            if (pv == null || sv == null) return;
            pv.setTranslationY(playScrollY > 0f ? -sv.scrollPos() * dpr : 0f);
        }

        void onAct(String v) {
            if (v == null) return;
            if ("mp.close".equals(v)) {
                closeSheetAnim();
            } else if ("mt.retry".equals(v)) {
                state = "loading";
                asked = "";
                render();
            } else if (v.startsWith("mt.l.")) {
                try {
                    int i = Integer.parseInt(v.substring(5));
                    if (i < 0 || i >= lines.size()) return;
                    line = lines.get(i);
                    day = "";
                    dk = "";
                    render();
                } catch (NumberFormatException e) {
                    // 무시
                }
            } else if (v.startsWith("mt.d.")) {
                day = v.substring(5);
                if (!res.containsKey(line + "|" + day)) {
                    needLine = line;
                    needDay = day;
                    state = "loading";
                }
                render();
            } else if (v.startsWith("mt.k.")) {
                try {
                    int i = Integer.parseInt(v.substring(5));
                    if (i < 0 || i >= dks.size()) return;
                    dk = dks.get(i);
                    render();
                } catch (NumberFormatException e) {
                    // 무시
                }
            }
        }

        String body() {
            JSONObject o = new JSONObject();
            try {
                JSONObject f = new JSONObject();
                f.put("part", "tt");
                f.put("stn", name);
                f.put("sl", "");
                f.put("reg", "seoul");
                f.put("th", theme);
                JSONObject t = new JSONObject();
                t.put("sv", 1);
                t.put("st", state);
                JSONObject sel = new JSONObject();
                sel.put("line", line);
                sel.put("day", day);
                sel.put("dk", dk);
                t.put("sel", sel);
                JSONObject rs = new JSONObject();
                for (Map.Entry<String, String> e : res.entrySet()) rs.put(e.getKey(), new JSONObject(e.getValue()));
                t.put("res", rs);
                f.put("tt", t);
                o.put("cap", Wire.CAP);
                o.put("f", f);
            } catch (Exception e) {
                // 빈 요청이 가면 서버가 거절한다
            }
            return o.toString();
        }

        /** 처음 요청(고른 것도 받아 둔 것도 없는 요청)인가 — 이 요청의 답만 잠깐 기억해 둔다. */
        boolean initial() {
            return res.isEmpty() && line.isEmpty() && day.isEmpty() && dk.isEmpty() && "loading".equals(state);
        }

        void apply(String r, ScreenCore.Screen sc) {
            readInfo(r);
            sv.setScreen(sc, true);
            playPlace();
            if (need && !"fail".equals(state)) fetch();
        }

        void render() {
            final int my = ++gen;
            final String b = body();
            final boolean first = initial();
            if (first) {                                               // 방금 본 역이면 기다림 없이(다음 열차 시각이 든 화면이라 150초만)
                String hit = ttHit(b);
                ScreenCore.Screen hs = hit == null ? null : SvHost.parse(SvHost.strip(hit));
                if (hs != null) {
                    apply(hit, hs);
                    return;
                }
            }
            Wire.EX.execute(new Runnable() {
                @Override
                public void run() {
                    final String r = Wire.post("/screen/map", b, 10000);
                    final ScreenCore.Screen sc = r == null ? null : SvHost.parse(SvHost.strip(r));
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            if (my != gen || tt != TtSheet.this) return;
                            if (sc == null) {
                                toast("시간표를 불러오지 못했어요");
                                if (res.isEmpty()) closeSheet();
                                return;
                            }
                            apply(r, sc);
                            if (first && !need) ttPut(b, r);           // 서버가 다 채운 화면만 둔다
                        }
                    });
                }
            });
        }

        void readInfo(String r) {
            need = false;
            try {
                JSONObject im = new JSONObject(r).optJSONObject("info");
                if (im == null) return;
                fill(im.optJSONArray("lines"), lines);
                fill(im.optJSONArray("dks"), dks);
                JSONObject fl = im.optJSONObject("fill");
                if (fl != null) {
                    Iterator<String> it = fl.keys();
                    while (it.hasNext()) {
                        String k = it.next();
                        JSONObject val = fl.optJSONObject(k);
                        if (val != null && k.length() <= 40) res.put(k, val.toString());
                    }
                    state = "ok";
                }
                line = im.optString("line", line);
                day = im.optString("day", day);
                dk = im.optString("dk", dk);
                JSONObject nd = im.optJSONObject("need");
                if (nd != null) {
                    need = true;
                    needLine = nd.optString("line", "");
                    needDay = nd.optString("day", "");
                }
            } catch (Exception e) {
                need = false;
            }
        }

        void fill(JSONArray a, ArrayList<String> out) {
            if (a == null) return;
            out.clear();
            for (int i = 0; i < a.length(); i++) out.add(a.optString(i, ""));
        }

        /** 서버가 못 채운 시간표만 기기가 /next-train 으로 한 번 받는다. 같은 요청은 두 번 묻지 않는다. */
        void fetch() {
            final String key = needLine + "|" + needDay + "|" + lines.size();
            if (key.equals(asked)) return;
            asked = key;
            final boolean first = needDay.isEmpty();
            final String nl = needLine, nd = needDay;
            final ArrayList<String> ls = new ArrayList<String>(lines);
            final int my = gen;
            Wire.EX.execute(new Runnable() {
                @Override
                public void run() {
                    JSONObject o = new JSONObject();
                    JSONArray items = new JSONArray();
                    long now = System.currentTimeMillis();
                    try {
                        if (first) {
                            for (int i = 0; i < ls.size() && i < 20; i++) {
                                JSONObject it = new JSONObject();
                                it.put("id", i);
                                it.put("op", "timetable");
                                it.put("line", ls.get(i));
                                it.put("from", name);
                                it.put("baseMs", now);
                                items.put(it);
                            }
                        } else {
                            JSONObject it = new JSONObject();
                            it.put("id", 0);
                            it.put("op", "timetable");
                            it.put("line", nl);
                            it.put("from", name);
                            it.put("day", nd);
                            it.put("baseMs", now);
                            items.put(it);
                        }
                        o.put("items", items);
                    } catch (Exception e) {
                        // 빈 요청
                    }
                    final String r = Wire.post("/next-train", o.toString(), 12000);
                    final LinkedHashMap<String, String> got = new LinkedHashMap<String, String>();
                    if (r != null) {
                        try {
                            JSONArray arr = new JSONObject(r).optJSONArray("items");
                            if (arr != null) {
                                for (int i = 0; i < arr.length(); i++) {
                                    JSONObject x = arr.optJSONObject(i);
                                    if (x == null) continue;
                                    int id = x.optInt("id", -1);
                                    String ln = first ? (id >= 0 && id < ls.size() ? ls.get(id) : "") : nl;
                                    if (ln.isEmpty()) continue;
                                    got.put(ln + "|" + (first ? "-" : nd), x.toString());
                                }
                            }
                        } catch (Exception e) {
                            got.clear();
                        }
                    }
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            if (tt != TtSheet.this || my != gen) return;
                            if (got.isEmpty()) {
                                state = "fail";
                            } else {
                                res.putAll(got);
                                state = "ok";
                            }
                            render();
                        }
                    });
                }
            });
        }
    }


    private String pfSig = "";
    private long pfAt = 0L;

    /**
     * 가까운 정류장이 정해져 도착정보가 뜨면, 그 정류장 노선들의 정류장 표를 모두 동시에 뒤에서 받아 기기에 둔다(길동무 brPrefetch).
     * 노선 줄을 누르면 표는 바로 그리고 버스 위치만 새로 받는다. 같은 정류장·노선이면 10분 안에는 다시 하지 않는다.
     */
    /** 길동무처럼 시간표 창을 아래로 부드럽게 내린 뒤 닫는다(160~240ms 감속). */
    private void closeSheetAnim() {
        final TtSheet ts = tt;
        final Dialog dlg = sheet;
        if (ts == null || dlg == null || ts.dv == null) {
            closeSheet();
            return;
        }
        tt = null;
        ts.gen++;
        sheet = null;
        if (metro != null) metro.setCover(0f);
        ts.dv.animate().alpha(0f).translationY(ts.dv.getHeight() * 0.35f).setDuration(200L).setInterpolator(new android.view.animation.PathInterpolator(0.4f, 0f, 0.2f, 1f)).withEndAction(new Runnable() {
            @Override
            public void run() {
                try {
                    dlg.dismiss();
                } catch (Throwable t) {
                    // 이미 닫힘
                }
            }
        }).start();
    }

    private void closeSheet() {
        TtSheet ts = tt;
        tt = null;
        if (ts != null) ts.gen++;
        Dialog d = sheet;
        sheet = null;
        if (d != null) {
            try {
                d.dismiss();
            } catch (Throwable t) {
                // 이미 닫힘
            }
        }
        if (metro != null) metro.setCover(0f);
    }

    private void toast(String s) {
        try {
            Toast.makeText(ctx, s, Toast.LENGTH_SHORT).show();
        } catch (Throwable t) {
            // 무시
        }
    }
}
