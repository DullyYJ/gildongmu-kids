package com.dullyyj.kids;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.Toast;

/**
 * 가족구성원이 부모님께 알리는 세 가지 — 긴급 호출 · 안전하게 도착했어요 · 데리러 와 주세요(s399).
 *
 * 홈의 놀기 박스 아래 단추(안전 도착 · 데리러 와줘 · s588 긴급 호출)와 홈 10초 꾹 누르기가 아래를 부른다(주 스레드에서):
 *   Calls.sos(activity)      — 10초 세기(취소 · 119 단추) → 부모님 두 분께 알림 + 위치 → 부모님이 확인하면 이 화면에 글이 바뀐다
 *   Calls.arrived(activity)  — 눌러서 바로 "안전하게 도착했어요" (2분 안에 또 눌러도 알림은 한 번)
 *   Calls.pickup(activity)   — 한 번 물어보고 "데리러 와 주세요" → 부모님이 "지금 가요" 하면 이 화면에 글이 바뀐다
 *
 * 판단(알림 글 · 장소 이름 · 되풀이 막기 · 부모 확인)은 모두 서버(engine/kids-worker.js /c/call)가 한다. 여기는 누른 일을 보내고 서버가 준 글을 보여 주기만 한다.
 */
public final class Calls {
    private static final int COUNT = 10;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private Calls() {
    }

    // ───────── 과다 터치 방지: 1초에 3번 이상 누르면 알림은 한 번만 ─────────
    private static final TapGate GATE = new TapGate(1000L, 3);

    /** 누를 때마다 부른다. 1초 안에 3번 이상 누르면 첫 번째만 보내고 나머지는 무시한다(true = 이 누름은 무시). */
    static boolean burst() {
        return GATE.burst(SystemClock.uptimeMillis());
    }

    /** 연결된 부모님이 없으면 누를 수 없다(단추는 회색) — 마지막으로 서버에서 받은 연결 수로 정한다. */
    static boolean linkedOk() {
        return Core.engine != null && Core.engine.hasParent();
    }

    static void noParentToast(Activity a) {
        if (a != null && !a.isFinishing() && !a.isDestroyed()) Toast.makeText(a, "가족과 연결하면 쓸 수 있어요", Toast.LENGTH_SHORT).show();
    }

    private static void buzz(Activity a, long ms) {
        try {
            Vibrator v = (Vibrator) a.getSystemService(Activity.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
        } catch (Throwable ignored) {
            // 진동이 없어도 된다
        }
    }

    private static void dial119(Activity a) {
        try {
            a.startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:119")));
        } catch (Throwable ignored) {
            // 전화 앱이 없으면 건너뛴다
        }
    }

    private static boolean ready(Activity a) {
        if (a == null || a.isFinishing() || a.isDestroyed()) return false;
        if (Core.engine == null || !Core.engine.consented()) {
            Toast.makeText(a, "먼저 동의와 연결을 마쳐 주세요", Toast.LENGTH_SHORT).show();
            return false;
        }
        return true;
    }

    // ───────── 긴급 호출 ─────────

    /** 10초를 세고(취소할 수 있다) 부모님께 긴급 호출을 보낸다. 119 단추는 전화 앱의 119 번호 입력 화면을 연다(바로 걸지는 않는다). */
    public static void sos(Activity a) {
        sos(a, COUNT);
    }

    /** sec 초를 세고 보낸다(홈 화면을 10초 눌러 부를 때는 이미 오래 꾹 눌렀으니 5초만 센다). */
    public static void sos(final Activity a, final int sec) {
        if (burst() || !ready(a)) return;
        if (sosJob != null) {                                                   // 이미 보내는 중이다 — 창만 다시 보여 준다
            sosShow(a);
            return;
        }
        if (!linkedOk()) {                                                      // 받을 가족이 없는데 세기부터 하면 '알려졌다' 고 믿는다 — 바로 119 를 알려 준다
            noParent(a);
            return;
        }
        final int[] left = {sec};
        final boolean[] stop = {false};
        final Pop.Win d = Pop.show(a, "긴급 호출", sec + "초 뒤에 가족에게 알려요", false,
                new Pop.Btn("119", Pop.ALERT, new Runnable() {
                    @Override
                    public void run() {
                        stop[0] = true;
                        dial119(a);
                    }
                }),
                new Pop.Btn("취소", Pop.MAIN, new Runnable() {
                    @Override
                    public void run() {
                        stop[0] = true;
                    }
                }));
        final Runnable[] tick = new Runnable[1];
        tick[0] = new Runnable() {
            @Override
            public void run() {
                if (stop[0] || a.isFinishing() || a.isDestroyed()) {
                    d.dismiss();
                    return;
                }
                left[0]--;
                if (left[0] <= 0) {
                    d.dismiss();
                    sendSos(a);
                    return;
                }
                buzz(a, 40L);
                d.setMessage(left[0] + "초 뒤에 가족에게 알려요");
                MAIN.postDelayed(tick[0], 1000L);
            }
        };
        buzz(a, 120L);
        MAIN.postDelayed(tick[0], 1000L);
    }

    // s588: 보내는 동안 아무 표시가 없었고, 한 번 못 보내면 그대로 끝이었다. 이제 '보내는 중' 을 보여 주고, 못 보내면 저절로 다시 보내며, 그래도 안 되면 119 · 문자를 권한다(뒤에서는 계속 다시 보낸다).
    private static Object sosJob = null;             // 지금 보내는 중인 긴급 호출(없으면 null) — 취소하거나 보내면 바뀐다
    private static Pop.Win sosWin = null;
    private static int sosTries = 0;
    private static long sosFrom = 0L;
    private static boolean sosWarned = false;

    private static boolean alive(Activity a) {
        return a != null && !a.isFinishing() && !a.isDestroyed();
    }

    private static Pop.Btn btn119(final Activity a) {
        return new Pop.Btn("119", Pop.ALERT, new Runnable() {
            @Override
            public void run() {
                dial119(a);
            }
        });
    }

    /** 문자 앱에 글(지금 위치 링크 포함)을 채워 연다 — 받을 사람을 고르고 보내는 것은 사람이 한다. */
    private static Pop.Btn btnSms(final Activity a) {
        return new Pop.Btn("문자 보내기", Pop.PLAIN, new Runnable() {
            @Override
            public void run() {
                try {
                    a.startActivity(new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).putExtra("sms_body", Core.engine.sosSms()));
                } catch (Throwable ignored) {
                    Toast.makeText(a, "문자 앱을 열 수 없어요. 119에 전화해 주세요", Toast.LENGTH_LONG).show();
                }
            }
        });
    }

    private static void sendSos(final Activity a) {
        buzz(a, 400L);
        sosJob = new Object();
        sosTries = 0;
        sosWarned = false;
        sosFrom = SystemClock.elapsedRealtime();
        sosShow(a);
        sosTry(a, sosJob);
    }

    private static void sosShow(final Activity a) {
        if (sosWin != null) sosWin.dismiss();
        sosWin = null;
        if (!alive(a)) return;
        Pop.Btn stop = new Pop.Btn("그만 보내기", Pop.PLAIN, new Runnable() {
            @Override
            public void run() {
                sosJob = null;
                sosWin = null;
                Core.engine.callSend("sos", true, null);                      // 답만 못 받고 이미 갔을 수도 있다 — 취소도 함께 알린다
                Toast.makeText(a, "긴급 호출을 멈췄어요", Toast.LENGTH_SHORT).show();
            }
        });
        sosWin = sosWarned
                ? Pop.show(a, "아직 보내지 못했어요", "인터넷이 불안정해요. 연결될 때까지 계속 다시 보낼게요.\n급하면 119에 전화하거나 가족에게 문자를 보내 주세요.", false, btn119(a), btnSms(a), stop)
                : Pop.show(a, "긴급 호출", "가족에게 보내는 중이에요…", false, btn119(a), stop);
    }

    private static void sosTry(final Activity a, final Object job) {
        Core.engine.callSend("sos", false, new Engine.CallCb() {
            @Override
            public void done(boolean ok, int linked, boolean dup) {
            }

            @Override
            public void done(final boolean ok, final int linked, boolean dup, final int np) {
                if (ok && linked != 0) LocReq.watch(a.getApplicationContext());       // s428: 긴급 호출이 나가면 위치 보고를 바로 촘촘하게(이후는 서버가 정한 주기 w)
                MAIN.post(new Runnable() {
                    @Override
                    public void run() {
                        if (sosJob != job) return;                                 // 그 사이 그만 보냈다
                        if (ok) sosDone(a, linked, np);
                        else sosMissed(a, job);
                    }
                });
            }
        });
    }

    private static void sosDone(Activity a, int linked, int np) {
        sosJob = null;
        if (sosWin != null) sosWin.dismiss();
        sosWin = null;
        if (!alive(a)) return;
        buzz(a, 200L);
        if (linked == 0) noParent(a);
        else if (np == 0) Pop.show(a, "가족 폰에 알림이 가지 않아요", noPush() + ". 119에 전화하거나 문자를 보내 주세요.", true, btn119(a), btnSms(a), new Pop.Btn("닫기", Pop.MAIN, null));
        else status(a, "sos", "가족에게 알렸어요");
    }

    private static void sosMissed(final Activity a, final Object job) {
        sosTries++;
        long el = SystemClock.elapsedRealtime() - sosFrom;
        if (SosRetry.over(el)) {
            sosJob = null;
            if (sosWin != null) sosWin.dismiss();
            sosWin = null;
            if (alive(a)) failed(a, "sos", "10분 동안 보내지 못했어요. 119에 전화하거나 가족에게 문자를 보내 주세요");
            return;
        }
        if (!sosWarned && SosRetry.warn(sosTries, el)) {
            sosWarned = true;
            buzz(a, 400L);
            sosShow(a);
        } else if (!sosWarned && sosWin != null) sosWin.setMessage("보내지 못해서 다시 보내고 있어요… (" + (sosTries + 1) + "번째)");
        MAIN.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (sosJob == job) sosTry(a, job);
            }
        }, SosRetry.waitMs(sosTries));
    }

    private static void noParent(final Activity a) {
        Pop.show(a, "연결된 가족이 없어요", "지금 위급하면 119에 전화해 주세요", true,
                new Pop.Btn("닫기", Pop.PLAIN, null),
                new Pop.Btn("119", Pop.ALERT, new Runnable() {
                    @Override
                    public void run() {
                        dial119(a);
                    }
                }));
    }

    private static void failed(final Activity a, final String kind, String msg) {
        final boolean sos = "sos".equals(kind);
        Pop.Btn again = new Pop.Btn("다시 보내기", Pop.MAIN, new Runnable() {
            @Override
            public void run() {
                if (sos) sendSos(a);
                else sendPickup(a);
            }
        });
        Pop.Btn close = new Pop.Btn("닫기", Pop.PLAIN, null);
        if (sos) {
            Pop.show(a, "긴급 호출", msg, true, btn119(a), btnSms(a), again, close);
        } else {
            Pop.show(a, "데리러 와 주세요", msg, true, close, again);
        }
    }

    /** 보낸 뒤 상태 창: 서버가 정한 글(부모님이 확인하면 바뀐다)을 2초마다 읽어 보여 주고, "괜찮아요" 로 취소할 수 있다(최대 10분). */
    private static void status(final Activity a, final String kind, String first) {
        final boolean sos = "sos".equals(kind);
        final boolean[] gone = {false};
        Pop.Btn cancel = new Pop.Btn("괜찮아요(취소)", Pop.PLAIN, new Runnable() {
            @Override
            public void run() {
                Core.engine.callSend(kind, true, null);
                Toast.makeText(a, "취소했어요", Toast.LENGTH_SHORT).show();
            }
        });
        Pop.Btn close = new Pop.Btn("닫기", Pop.MAIN, null);
        final Pop.Win d = sos
                ? Pop.show(a, "긴급 호출", first, true, new Pop.Btn("119", Pop.ALERT, new Runnable() {
                    @Override
                    public void run() {
                        dial119(a);
                    }
                }), cancel, close)
                : Pop.show(a, "데리러 와 주세요", first, true, cancel, close);
        d.onDismiss(new Runnable() {
            @Override
            public void run() {
                gone[0] = true;
            }
        });
        final long end = System.currentTimeMillis() + 10 * 60000L;
        final Runnable[] poll = new Runnable[1];
        poll[0] = new Runnable() {
            @Override
            public void run() {
                if (gone[0] || a.isFinishing() || a.isDestroyed() || System.currentTimeMillis() > end) return;
                String t = Core.engine.callText();
                if (t != null && !t.isEmpty()) d.setMessage(t);
                MAIN.postDelayed(poll[0], 2000L);
            }
        };
        MAIN.postDelayed(poll[0], 2000L);
    }

    // ───────── 안전하게 도착했어요 ─────────

    /** 화면 단추용: 실수로 눌러도 부모님께 거짓 안심을 드리지 않게 한 번 물어본 뒤 알린다. */
    public static void arrivedAsk(final Activity a) {
        if (burst() || !ready(a)) return;
        if (!linkedOk()) { noParentToast(a); return; }
        Pop.show(a, "안전 도착", "안전하게 도착했다고 가족에게 알릴까요?", true,
                new Pop.Btn("아니요", Pop.PLAIN, null),
                new Pop.Btn("알리기", Pop.MAIN, new Runnable() {
                    @Override
                    public void run() {
                        arrived(a);
                    }
                }));
    }

    /** 눌러서 바로 "안전하게 도착했어요" 를 알린다(서버가 장소 이름을 붙이고, 2분 안의 되풀이는 알림을 또 보내지 않는다). */
    public static void arrived(final Activity a) {
        if (burst() || !ready(a)) return;
        Core.engine.callSend("arr", false, new Engine.CallCb() {
            @Override
            public void done(boolean ok, int linked, boolean dup) {
            }

            @Override
            public void done(final boolean ok, final int linked, final boolean dup, final int np) {
                MAIN.post(new Runnable() {
                    @Override
                    public void run() {
                        if (a.isFinishing() || a.isDestroyed()) return;
                        String m = !ok ? "보내지 못했어요. 연결을 확인해 주세요" : linked == 0 ? "연결된 가족이 없어요" : np == 0 ? noPush() : dup ? "방금 알렸어요" : "가족에게 안전하게 도착했다고 알렸어요";
                        Toast.makeText(a, m, Toast.LENGTH_LONG).show();
                    }
                });
            }
        });
    }

    /** 부모님이 아직 확인(법정대리인 확인 · 알림 설정)을 마치지 않아 알림을 받을 수 없을 때 아이에게 보여 주는 글. */
    static final String NO_PUSH = "가족이 아직 확인을 마치지 않아서 알림이 가지 않아요";
    /** s543: 서버가 알려 준 까닭 — ft 면 부모 폰의 길동무 알림이 꺼져 있다(확인은 마쳤다). */
    static volatile String npWhy = "";

    static String noPush() {
        return "ft".equals(npWhy) ? "가족 폰에서 길동무 알림이 꺼져 있어서 알림이 가지 않아요" : NO_PUSH;
    }

    // ───────── 데리러 와 주세요 ─────────

    /** "데리러 와 달라고 부모님께 알릴까요?" 를 물어보고 보낸다. */
    public static void pickup(final Activity a) {
        if (burst() || !ready(a)) return;
        if (!linkedOk()) { noParentToast(a); return; }
        Pop.show(a, "데리러 와 주세요", "가족에게 데리러 와 달라고 알릴까요?", true,
                new Pop.Btn("아니요", Pop.PLAIN, null),
                new Pop.Btn("알리기", Pop.MAIN, new Runnable() {
                    @Override
                    public void run() {
                        sendPickup(a);
                    }
                }));
    }

    private static void sendPickup(final Activity a) {
        Core.engine.callSend("pick", false, new Engine.CallCb() {
            @Override
            public void done(boolean ok, int linked, boolean dup) {
            }

            @Override
            public void done(final boolean ok, final int linked, final boolean dup, final int np) {
                if (ok && linked != 0) LocReq.watch(a.getApplicationContext());       // s428: 데리러 와줘도 마찬가지
                MAIN.post(new Runnable() {
                    @Override
                    public void run() {
                        if (a.isFinishing() || a.isDestroyed()) return;
                        if (!ok) failed(a, "pick", "보내지 못했어요. 연결을 확인해 주세요");
                        else if (linked == 0) Toast.makeText(a, "연결된 가족이 없어요", Toast.LENGTH_SHORT).show();
                        else if (np == 0) Pop.show(a, "데리러 와 주세요", noPush() + ". 가족에게 직접 말씀드려 주세요", true, new Pop.Btn("닫기", Pop.MAIN, null));
                        else status(a, "pick", "가족에게 알렸어요");
                    }
                });
            }
        });
    }
}
