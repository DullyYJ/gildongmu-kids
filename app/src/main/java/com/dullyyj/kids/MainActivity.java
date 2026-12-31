package com.dullyyj.kids;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.android.gms.tasks.CancellationTokenSource;
import com.google.android.gms.tasks.OnSuccessListener;

import com.dullyyj.subway.ScreenCore;
import com.dullyyj.subway.OpenHost;
import com.dullyyj.subway.ScreenView;

import org.json.JSONObject;

import java.util.ArrayList;

/**
 * 껍데기 — 엔진이 1초마다 판단한 결과(화면 JSON)를 받아 그리고, 눌림을 엔진에 넘기기만 한다.
 * 엔진 일은 전용 스레드("kids-engine")에서 하고, 메인 스레드는 그리기만 한다.
 */
public class MainActivity extends Activity {
    private static final int REQ_PERM = 7;
    private static final int REQ_BG = 8;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private HandlerThread ht;
    private Handler eh;
    private Renderer renderer;
    private String lastScr = "";
    private TabBar tabbar;
    private ScreenView hdrView;
    private ScreenView pillView;
    private String lastPill = "";
    private LinearLayout root;
    private FrameLayout outerV;
    private boolean running = false;
    // 아래 셋은 엔진 스레드에서만 쓴다
    private int lastRev = -1;
    private String lastTab = "";
    private String lastTheme = "";
    private String lastHdr = "";
    private String lastSheet = "";
    private long lastQuick = 0L;

    private final Runnable loop = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            step();
            eh.postDelayed(this, 1000L);
        }
    };

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Core.init(getApplicationContext());
        com.dullyyj.subway.SceneCore.DROP_HOOK = new com.dullyyj.subway.SceneCore.DropHook() {          // 가족구성원이 친구를 공중에서 떨어뜨리면 부모 "뭐하니?"에 한 줄
            @Override
            public void drop(String id, double lift) {
                if (Core.engine != null) Core.engine.dropEv(id, lift);
            }
        };
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        ht = new HandlerThread("kids-engine");
        ht.start();
        eh = new Handler(ht.getLooper());

        renderer = new Renderer(this, new Renderer.Cb() {
            @Override
            public void call(String v, String arg) {
                act(v, arg);
            }
        });
        renderer.setRefresh(new Runnable() {
            @Override
            public void run() {
                eh.post(new Runnable() {
                    @Override
                    public void run() {
                        lastRev = -1;
                        step();
                    }
                });
            }
        });
        // 장면에서 공부 중인 친구를 건드리면 엔진에 알린다(화내는 동작은 장면이 바로 그린다)
        Poke.setSink(new Poke.Sink() {
            @Override
            public void angry(final String id) {
                eh.post(new Runnable() {
                    @Override
                    public void run() {
                        Core.engine.angered(id, System.currentTimeMillis());
                        step();
                    }
                });
            }

            @Override
            public void pick(String id, String what) {
                act("kid.pick:" + id + ":" + what, "");
            }
        });
        Poke.setCaller(new Poke.Caller() {                                // 장면 아래 모서리 단추(안전 도착 · 데리러 와줘)
            @Override
            public void call(final String what) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if ("off".equals(what)) Calls.noParentToast(MainActivity.this);
                        else if ("arr".equals(what)) Calls.arrivedAsk(MainActivity.this);
                        else if ("pick".equals(what)) Calls.pickup(MainActivity.this);
                    }
                });
            }
        });
        tabbar = new TabBar(this);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        // 맨 위 흐르는 응원 문구(길동무와 같은 그리개 · 높이 43dp)
        hdrView = SvHost.make(this, null);
        hdrView.setDpr(getResources().getDisplayMetrics().density * 0.7f);
        hdrView.setVisibility(View.GONE);
        root.addView(hdrView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(28.7f * getResources().getDisplayMetrics().density)));
        root.addView(renderer.view(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(tabbar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(48f * getResources().getDisplayMetrics().density)));
        // 상태 표시줄 · 내비게이션 막대 자리를 비우고, 상태 표시줄 자리는 길동무처럼 늘 검정으로 채운다
        final FrameLayout outer = new FrameLayout(this);
        outer.setBackgroundColor(0xFF000000);
        final View sbStrip = new View(this);
        sbStrip.setBackgroundColor(0xFF000000);
        outer.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        outer.addView(sbStrip, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, Gravity.TOP));
        // 출발한 뒤 화면 아래(탭 위)에 뜨는 남은 거리 알약 — 엔진이 준 화면을 그릴 뿐, 눌림은 엔진에 넘긴다
        pillView = SvHost.make(this, new SvHost.Cb() {
            @Override
            public void act(String kind, String v) {
                if ("call".equals(kind) && v != null) MainActivity.this.act(v, "");
            }
        }, new SvHost.Size() {
            @Override
            public void h(final float dp) {
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        ViewGroup.LayoutParams pl = pillView.getLayoutParams();
                        int hh = Math.max(1, Math.round(dp * getResources().getDisplayMetrics().density));
                        if (pl != null && pl.height != hh) {
                            pl.height = hh;
                            pillView.setLayoutParams(pl);
                        }
                    }
                });
            }
        });
        pillView.setVisibility(View.GONE);
        FrameLayout.LayoutParams pillLp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.round(90f * getResources().getDisplayMetrics().density), Gravity.BOTTOM);
        pillLp.bottomMargin = Math.round(48f * getResources().getDisplayMetrics().density);
        outer.addView(pillView, pillLp);
        // 안드로이드 15+(targetSdk 35+)는 앱이 화면 끝까지 그려지므로, 상태 표시줄 · 내비게이션 막대 · 노치 · 키보드 자리를 직접 비운다.
        outer.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                androidx.core.graphics.Insets si = androidx.core.view.WindowInsetsCompat.toWindowInsetsCompat(in, v).getInsets(
                        androidx.core.view.WindowInsetsCompat.Type.systemBars()
                                | androidx.core.view.WindowInsetsCompat.Type.displayCutout()
                                | androidx.core.view.WindowInsetsCompat.Type.ime());
                root.setPadding(si.left, si.top, si.right, si.bottom);
                FrameLayout.LayoutParams pl2 = (FrameLayout.LayoutParams) pillView.getLayoutParams();
                pl2.bottomMargin = si.bottom + Math.round(48f * getResources().getDisplayMetrics().density);
                pl2.leftMargin = si.left;
                pl2.rightMargin = si.right;
                pillView.setLayoutParams(pl2);
                ViewGroup.LayoutParams lp = sbStrip.getLayoutParams();
                if (lp.height != si.top) {
                    lp.height = si.top;
                    sbStrip.setLayoutParams(lp);
                }
                return in;
            }
        });
        outerV = outer;
        setContentView(outer);
        registerBack();
        try {
            Engine.appVer = getPackageManager().getPackageInfo(getPackageName(), 0).versionName + " (" + getPackageManager().getPackageInfo(getPackageName(), 0).versionCode + ")";
        } catch (Throwable t) {
            Engine.appVer = "";
        }
        Engine.sendFail = new Runnable() {
            @Override
            public void run() {
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        if (running) android.widget.Toast.makeText(MainActivity.this, "보내지 못했어요. 연결을 확인하고 다시 해 주세요", android.widget.Toast.LENGTH_LONG).show();
                    }
                });
            }
        };
        if (b == null) OpenHost.show(this); // 켤 때 오프닝: 길동무와 똑같은 한 갈래(OpenHost) — 시간대 · 날씨 · 친구 · 움직임이 같다
    }

    // ───────── 홈 화면 아무 데나 10초 꾹 누르면 긴급 호출 ─────────
    // 눌림을 가로채지 않고 지켜보기만 한다(장면 · 카드 · 스크롤은 평소대로). 손가락이 움직이거나 떼어지거나 두 손가락이 되면 취소.
    private static final long HOLD_MS = 10000L;
    private final android.os.Handler holdH = new android.os.Handler(android.os.Looper.getMainLooper());
    private float holdX, holdY;
    private final Runnable holdFire = new Runnable() {
        @Override
        public void run() {
            if (isFinishing() || isDestroyed() || !running) return;
            if (Core.engine.consented() && "home".equals(Core.engine.tab())) Calls.sos(MainActivity.this, 5);
        }
    };

    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent ev) {
        try {
            switch (ev.getActionMasked()) {
                case android.view.MotionEvent.ACTION_DOWN:
                    holdH.removeCallbacks(holdFire);
                    holdX = ev.getRawX();
                    holdY = ev.getRawY();
                    if (running && Core.engine != null && Core.engine.consented() && "home".equals(Core.engine.tab())) holdH.postDelayed(holdFire, HOLD_MS);
                    break;
                case android.view.MotionEvent.ACTION_MOVE:
                    if (Math.hypot(ev.getRawX() - holdX, ev.getRawY() - holdY) > 24f * getResources().getDisplayMetrics().density) holdH.removeCallbacks(holdFire);
                    break;
                case android.view.MotionEvent.ACTION_POINTER_DOWN:
                case android.view.MotionEvent.ACTION_UP:
                case android.view.MotionEvent.ACTION_CANCEL:
                    holdH.removeCallbacks(holdFire);
                    break;
                default:
                    break;
            }
        } catch (Throwable ignored) {
            // 지켜보다 실패해도 평소 동작은 그대로
        }
        return super.dispatchTouchEvent(ev);
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        setIntent(it);
    }

    /** s587: 대화 · 퀘스트 알림을 눌러 들어왔으면 그 탭을 연다(한 번만). */
    private void goFromPush() {
        Intent it = getIntent();
        String go = it == null ? null : it.getStringExtra("go");
        if (go == null) return;
        it.removeExtra("go");
        if (Core.engine.consented() && ("chat".equals(go) || "quest".equals(go))) act("tab." + go, "");
    }

    @Override
    protected void onResume() {
        super.onResume();
        goFromPush();
        Core.engine.setFg(true);
        firstSetup();
        Push.fg = true;
        if (!running) {
            running = true;
            eh.post(new Runnable() {
                @Override
                public void run() {
                    lastRev = -1;
                }
            });
            eh.post(loop);
        }
        if (Core.engine.locOn() && hasLocPerm()) startLoc();
        quickFix();
        permCheck();                                              // s588: 휴대폰 설정에서 권한을 바꾸고 돌아왔을 수 있다
    }

    @Override
    protected void onPause() {
        running = false;
        eh.removeCallbacks(loop);
        Core.engine.setFg(false);
        Push.fg = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        running = false;
        Poke.setSink(null);
        Poke.setCaller(null);
        holdH.removeCallbacks(holdFire);
        unregisterBack();
        if (renderer != null) renderer.destroy();
        if (ht != null) ht.quitSafely();
        super.onDestroy();
    }

    /** 뒤로가기를 우리가 처리했으면 true. 안드로이드 16(targetSdk 36)에서는 onBackPressed 가 불리지 않아 아래 콜백으로도 같은 길을 탄다. */
    private boolean handleBack() {
        if (OpenHost.back()) return true; // 오프닝이 떠 있으면 오프닝만 닫는다
        if (Core.engine != null && Core.engine.consented() && !"home".equals(Core.engine.tab())) {
            act("tab.home", "");
            return true;
        }
        return false;
    }

    @Override
    public void onBackPressed() {
        if (!handleBack()) super.onBackPressed();
    }

    private Object backCb;

    private void registerBack() {
        if (Build.VERSION.SDK_INT < 33 || backCb != null) return;
        final android.window.OnBackInvokedCallback cb = new android.window.OnBackInvokedCallback() {
            @Override
            public void onBackInvoked() {
                if (!handleBack()) finish();
            }
        };
        backCb = cb;
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
    }

    private void unregisterBack() {
        if (Build.VERSION.SDK_INT < 33 || backCb == null) return;
        try {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback) backCb);
        } catch (Throwable ignored) {
            // 이미 풀렸으면 그대로
        }
        backCb = null;
    }

    // ───────── 엔진 ↔ 화면 ─────────
    /** 엔진 스레드에서: 한 틱 돌리고, 바뀐 게 있으면 새 화면을 그리게 넘긴다. */
    private void step() {
        Engine en = Core.engine;
        long nowT = System.currentTimeMillis();
        en.tick(nowT);
        android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
        en.setView(Math.round(renderer.view().getHeight() / dm.density));
        askScene(en, nowT);
        askDong(en, nowT);
        final String theme = en.theme();
        final String tab = en.tab();
        int rev = en.rev();
        final String vil = en.village();
        final boolean cons = en.consented();
        final String hd = en.hdr();
        if (!hd.equals(lastHdr)) {
            lastHdr = hd;
            final ScreenCore.Screen hs = SvHost.parse(hd);
            ui.post(new Runnable() {
                @Override
                public void run() {
                    hdrShow(hs, theme);
                }
            });
        }
        if (rev != lastRev || !tab.equals(lastTab) || !theme.equals(lastTheme)) {
            lastRev = rev;
            lastTab = tab;
            lastTheme = theme;
            final String scr = en.screen(tab);
            final String bar = en.tabbar(tab);
            final ScreenCore.Screen pre = !cons || "home".equals(tab) ? SvHost.parse(scr) : null;
            ui.post(new Runnable() {
                @Override
                public void run() {
                    show(theme, scr, bar, vil, pre);
                }
            });
        } else {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    renderer.village(vil);
                }
            });
        }
        // 처음 켰을 때의 동의 창은 홈 화면 위로 올라온다(동의하면 내려간다)
        final String ns = cons ? en.noticeSheet() : "", pr = cons ? en.promptSheet() : "";
        final String mgs = cons ? en.mgSheet() : "";
        final String more = cons ? en.moreSheet() : "";                       // s588: 가족과 연결하기 · 의견 보내기
        final String sheet = cons ? (!mgs.isEmpty() ? mgs : !more.isEmpty() ? more : !ns.isEmpty() ? ns : !pr.isEmpty() ? pr : en.dressSheet()) : en.consentSheet();
        final String pl = en.pill();
        if (!pl.equals(lastPill)) {
            lastPill = pl;
            final ScreenCore.Screen ps = SvHost.parse(pl);
            ui.post(new Runnable() {
                @Override
                public void run() {
                    pillShow(ps, theme);
                }
            });
        }
        if (!sheet.equals(lastSheet)) {
            lastSheet = sheet;
            ui.post(new Runnable() {
                @Override
                public void run() {
                    renderer.consent(sheet, cons);
                }
            });
        }
    }

    /** 장면(해변 친구들)과 날씨는 길동무 서버가 정한 값을 받아 올 뿐이다 — 뒤 스레드에서 받아 엔진에 넘긴다. */
    private void askScene(Engine en, long now) {
        if (!en.sceneDue(now)) return;
        en.sceneAsked(now);
        final String body = en.sceneBody(now);
        Wire.EX.execute(new Runnable() {
            @Override
            public void run() {
                String r = Wire.post("/scene", body, 8000);
                if (r != null) {
                    Core.engine.setScene(r, System.currentTimeMillis());
                    OpenHost.saveWx(MainActivity.this, r); // 다음에 켤 때 오프닝 배경이 쓸 마지막 날씨(엔진이 알려 준 것만)
                }
            }
        });
    }

    /** 동네 이름은 길동무 서버에 좌표를 보내 받아 온다 — 뒤 스레드에서 받아 엔진에 넘길 뿐이다. */
    private void askDong(final Engine en, long now) {
        if (!en.dongDue(now)) return;
        en.dongAsked(now);
        final double[] w = en.where();
        final String url = en.dongUrl();
        if (w == null || url.isEmpty()) return;
        Wire.EX.execute(new Runnable() {
            @Override
            public void run() {
                String r = Wire.get(url, 6000);
                if (r != null) Core.engine.setDong(r, w[0], w[1]);
            }
        });
    }

    private void pillShow(ScreenCore.Screen ps, String theme) {
        if (ps == null) {
            pillView.setVisibility(View.GONE);
            return;
        }
        pillView.setPalette(SvHost.palette(theme));
        pillView.setScreen(ps, true);
        pillView.setVisibility(View.VISIBLE);
    }

    private void hdrShow(ScreenCore.Screen hs, String theme) {
        if (hs == null) {
            hdrView.setVisibility(View.GONE);
            return;
        }
        hdrView.setPalette(SvHost.palette(theme));
        hdrView.setScreen(hs, true);
        hdrView.setVisibility(View.VISIBLE);
    }

    private void show(String theme, String scr, String bar, String vil, ScreenCore.Screen pre) {
        Pal.set(theme);
        applyBars();
        root.setBackgroundColor(Pal.c(Pal.BG));
        hdrView.setPalette(SvHost.palette(theme));
        View ff = getCurrentFocus();
        final boolean typing = ff instanceof android.widget.EditText && ff.isShown() && isInside(ff, renderer.view());          // 글을 치는 중이었나(퀘스트·대화 입력칸)
        final int selA = typing ? ((android.widget.EditText) ff).getSelectionStart() : 0;
        final CharSequence oldHint = typing ? ((android.widget.EditText) ff).getHint() : null;
        if (typing && scr.equals(lastScr)) { renderer.village(vil); }          // 치는 중에 같은 화면이 다시 오면 다시 그리지 않는다(입력칸·키보드 그대로)
        else {
            lastScr = scr;
            renderer.build(scr, pre);
            renderer.village(vil);
            android.widget.EditText ne = firstEdit(renderer.view());
            if (ne == null) hideKeyboard();                                   // 글 칠 칸이 없는 화면(홈 등)에는 키보드가 남거나 올라오지 않는다
            else if (typing && String.valueOf(ne.getHint()).equals(String.valueOf(oldHint))) refocus(renderer.view(), selA);          // 같은 입력칸으로 다시 그려진 때만 키보드를 되돌린다
            else if (typing) hideKeyboard();                                  // 다른 화면의 입력칸 — 키보드는 내린다(저절로 올라오지 않게)
        }
        tabbar.set(bar, new TabBar.Cb() {
            @Override
            public void tab(String id) {
                act("tab." + id, "");
            }
        });
        tabbar.setVisibility(tabbar.count() > 0 ? View.VISIBLE : View.GONE);
    }

    private void hideKeyboard() {
        try {
            View f = getCurrentFocus();
            if (f != null) f.clearFocus();
            android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            View t = f != null ? f : getWindow().getDecorView();
            if (im != null) im.hideSoftInputFromWindow(t.getWindowToken(), 0);
        } catch (Throwable ignored) {
        }
    }

    private static boolean isInside(View v, View root) {
        for (android.view.ViewParent p = v.getParent(); p != null; p = p.getParent()) if (p == root) return true;
        return false;
    }

    /** 화면이 새로 그려져도(소식이 와서) 치던 입력칸의 키보드가 닫히지 않게: 새 입력칸에 포커스·커서를 되돌리고 키보드를 다시 올린다(쓰던 글은 Renderer 가 보관). */
    private void refocus(View root, final int sel) {
        final android.widget.EditText et = firstEdit(root);
        if (et == null) return;
        et.post(new Runnable() {
            @Override
            public void run() {
                try {
                    et.requestFocus();
                    int n = et.getText().length();
                    et.setSelection(Math.max(0, Math.min(sel, n)));
                    android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                    if (im != null) im.showSoftInput(et, 0);
                } catch (Throwable ignored) {
                }
            }
        });
    }

    private static android.widget.EditText firstEdit(View v) {
        if (v.getVisibility() != View.VISIBLE) return null;                   // 숨겨진 칸(홈에서는 가려진 대화 화면의 입력칸)은 입력칸으로 치지 않는다 — 안 그러면 홈에서 키보드가 계속 되살아난다
        if (v instanceof android.widget.EditText) return (android.widget.EditText) v;
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) { android.widget.EditText e = firstEdit(g.getChildAt(i)); if (e != null) return e; }
        }
        return null;
    }

    private void applyBars() {
        Window w = getWindow();
        if (outerV != null) outerV.setBackgroundColor(Pal.c(Pal.NAV));          // 15+ 에서는 막대 색이 무시되고 뒤가 비쳐 보이므로 내비게이션 막대 자리는 탭 막대 색으로 채운다
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(0xFF000000);                   // 상태 표시줄은 길동무처럼 늘 검정 + 흰 아이콘
            w.setNavigationBarColor(Pal.c(Pal.NAV));
        }
        WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, w.getDecorView());
        ic.setAppearanceLightStatusBars(false);
        ic.setAppearanceLightNavigationBars(!Pal.dark);
    }

    /** 눌림은 그대로 엔진에 넘긴다. 결과로 나온 명령(위치 권한·시작·멈춤)만 여기서 한다. */
    private void act(final String v, final String arg) {
        if ("kid.arr".equals(v) || "kid.pick".equals(v) || "kid.sos".equals(v)) {                    // 놀기 박스 아래 호출 단추 — 확인 창 · 연타 방지 · 연결 확인은 Calls 가 한다
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if ("kid.sos".equals(v)) Calls.sos(MainActivity.this, 5);
                    else if ("kid.arr".equals(v)) Calls.arrivedAsk(MainActivity.this);
                    else Calls.pickup(MainActivity.this);
                }
            });
            return;
        }
        if (v != null && !v.startsWith("clean:") && !v.startsWith("sel:") && !v.startsWith("kid.pick:")) Buzz.play(this, "tap");     // 버튼을 누를 때마다 짧은 진동(친구를 만질 때는 그 친구의 진동이 따로 있다)
        eh.post(new Runnable() {
            @Override
            public void run() {
                String res = Core.engine.call(v, arg, System.currentTimeMillis());
                handle(res);
                step();
            }
        });
    }

    private void handle(String res) {
        if (res == null || res.isEmpty()) return;
        String cmd = "";
        try {
            cmd = new JSONObject(res).optString("cmd");
        } catch (Exception e) {
            cmd = "";
        }
        if ("perm".equals(cmd)) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    askPerms();
                }
            });
        } else if ("loc.start".equals(cmd)) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    startLoc();
                }
            });
        } else if ("loc.stop".equals(cmd)) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    stopLoc();
                }
            });
        } else if ("perm.open".equals(cmd)) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    permOpen();
                }
            });
        } else if ("share".equals(cmd)) {
            final String tx = opt(res, "text"), ti = opt(res, "title");
            if (!tx.isEmpty()) ui.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, ti).putExtra(Intent.EXTRA_TEXT, tx), ti));
                    } catch (Throwable t) {
                        android.widget.Toast.makeText(MainActivity.this, "보낼 앱을 열 수 없어요. 비밀키를 직접 알려 주세요", android.widget.Toast.LENGTH_LONG).show();
                    }
                }
            });
        } else if ("open".equals(cmd)) {
            final String u = optUrl(res);
            if (u.startsWith(Kid.BASE + "/legal/")) {                 // 처리방침 · 이용약관 — 우리 서버 주소만 연다
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(u)));
                        } catch (Throwable t) {
                            // 열 앱이 없으면 그대로
                        }
                    }
                });
            }
        }
    }

    private static String optUrl(String res) {
        return opt(res, "url");
    }

    private static String opt(String res, String k) {
        try {
            return new JSONObject(res).optString(k, "");
        } catch (Exception e) {
            return "";
        }
    }

    // ───────── 위치 권한·서비스 ─────────
    private boolean hasLocPerm() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** 앱을 처음 쓸 때(동의 뒤) 필요한 권한을 한꺼번에 차례로 받는다: 위치 · 알림 → 항상 허용(백그라운드 위치) → 배터리 사용 최적화 중지. 이미 쓰던 기기도 한 번은 이어서 받는다. */
    private void firstSetup() {
        final android.content.SharedPreferences sp = getSharedPreferences("kids_setup", MODE_PRIVATE);
        if (sp.getBoolean("all", false)) return;
        eh.post(new Runnable() {
            @Override
            public void run() {
                if (!Core.engine.consented()) return;
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        sp.edit().putBoolean("all", true).apply();
                        askPerms();
                    }
                });
            }
        });
    }

    /** 위치 · 알림을 받은 뒤 이어지는 단계. 각 단계는 한 번만 묻는다(거절해도 다시 조르지 않는다). */
    private void setupNext() {
        try {
            android.content.SharedPreferences sp = getSharedPreferences("kids_setup", MODE_PRIVATE);
            if (Build.VERSION.SDK_INT >= 29 && hasLocPerm() && !sp.getBoolean("bg", false)
                    && checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                sp.edit().putBoolean("bg", true).apply();
                askAlways();
                return;
            }
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(android.content.Context.POWER_SERVICE);
            if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName()) && !sp.getBoolean("batt", false)) {
                sp.edit().putBoolean("batt", true).apply();
                try {
                    startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, android.net.Uri.parse("package:" + getPackageName())));
                } catch (Throwable t) {
                    try {
                        startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                    } catch (Throwable t2) {
                        // 설정 화면을 못 열어도 앱은 계속 쓴다
                    }
                }
            }
        } catch (Throwable t) {
            // 권한 단계가 실패해도 앱은 계속 쓴다
        }
    }

    /** s588: '항상 허용' 은 왜 필요한지 먼저 말하고 묻는다 — 아무 말 없이 설정 화면이 떠서 대부분 그냥 닫았다. */
    private void askAlways() {
        Pop.show(this, "앱을 닫아도 가족이 볼 수 있게", "길동무 패밀리는 앱을 닫거나 쓰지 않을 때도 위치를 모아, 가족에게 내 위치와 집 · 학교 도착 알림을 보내요.\n\n다음 화면에서 '항상 허용'을 골라 주세요. 연결한 가족만 볼 수 있고, 설정에서 언제든 끌 수 있어요.", false,
                new Pop.Btn("나중에", Pop.PLAIN, new Runnable() {
                    @Override
                    public void run() {
                        setupNext();
                    }
                }),
                new Pop.Btn("다음", Pop.MAIN, new Runnable() {
                    @Override
                    public void run() {
                        requestPermissions(new String[] {Manifest.permission.ACCESS_BACKGROUND_LOCATION}, REQ_BG);
                    }
                }));
    }

    private void permCheck() {
        eh.post(new Runnable() {
            @Override
            public void run() {
                LocPerm.tell(MainActivity.this);
            }
        });
    }

    /** 홈 · 설정의 '설정 열기': 폰이 아직 물어볼 수 있으면 바로 묻고, 더는 못 물으면(두 번 거절) 휴대폰 설정 화면을 연다. */
    private void permOpen() {
        String p = LocPerm.state(this);
        try {
            if ("gps".equals(p)) {
                startActivity(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS));
                return;
            }
            if ("no".equals(p) && shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) {
                askPerms();
                return;
            }
            if ("bg".equals(p) && Build.VERSION.SDK_INT >= 29 && shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_BACKGROUND_LOCATION)) {
                requestPermissions(new String[] {Manifest.permission.ACCESS_BACKGROUND_LOCATION}, REQ_BG);
                return;
            }
            if (!p.isEmpty()) startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getPackageName())));
        } catch (Throwable t) {
            android.widget.Toast.makeText(this, "휴대폰 설정 › 애플리케이션 › 길동무 패밀리 › 권한에서 바꿔 주세요", android.widget.Toast.LENGTH_LONG).show();
        }
        permCheck();
    }

    private void askPerms() {
        ArrayList<String> need = new ArrayList<String>();
        if (!hasLocPerm()) {
            need.add(Manifest.permission.ACCESS_FINE_LOCATION);
            need.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (need.isEmpty()) {
            setupNext();
            if (Core.engine.locOn()) startLoc();
            quickFix();
            return;
        }
        requestPermissions(need.toArray(new String[0]), REQ_PERM);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        permCheck();
        if (code == REQ_BG || code == REQ_PERM) {
            ui.postDelayed(new Runnable() {
                @Override
                public void run() {
                    setupNext();
                }
            }, 300L);
        }
        if (code != REQ_PERM) return;
        if (hasLocPerm()) {
            if (Core.engine.locOn()) startLoc();
            quickFix();
        }
    }

    /** 날씨를 맞추려고 마지막으로 알려진 위치(없으면 새로 한 번)를 빨리 잡아 엔진에 넘긴다 — 부모에게 알리는 것과는 별개다. */
    private void quickFix() {
        if (!hasLocPerm()) return;
        long n = System.currentTimeMillis();
        if (n - lastQuick < 120000L) return;
        lastQuick = n;
        try {
            final FusedLocationProviderClient c = LocationServices.getFusedLocationProviderClient(this);
            c.getLastLocation().addOnSuccessListener(new OnSuccessListener<Location>() {
                @Override
                public void onSuccess(Location l) {
                    if (l != null) {
                        seen(l.getLatitude(), l.getLongitude());
                        return;
                    }
                    try {
                        CancellationTokenSource cts = new CancellationTokenSource();
                        c.getCurrentLocation(Priority.PRIORITY_BALANCED_POWER_ACCURACY, cts.getToken()).addOnSuccessListener(new OnSuccessListener<Location>() {
                            @Override
                            public void onSuccess(Location l2) {
                                if (l2 != null) seen(l2.getLatitude(), l2.getLongitude());
                            }
                        });
                    } catch (Throwable t) {
                        // 위치를 못 잡아도 앱은 계속 쓴다
                    }
                }
            });
        } catch (Throwable t) {
            // 위치를 못 잡아도 앱은 계속 쓴다
        }
    }

    private void seen(final double la, final double lo) {
        eh.post(new Runnable() {
            @Override
            public void run() {
                Core.engine.seenFix(la, lo);
                step();
            }
        });
    }

    private void startLoc() {
        if (!hasLocPerm()) return;
        try {
            startForegroundService(new Intent(this, LocationService.class));
        } catch (Throwable t) {
            // 서비스를 못 켜도 앱은 계속 쓴다
        }
    }

    private void stopLoc() {
        stopService(new Intent(this, LocationService.class));
    }
}
