package com.dullyyj.kids;

import java.util.ArrayList;
import java.util.List;

/**
 * s587 지나간 길 기록(순수 자바 — 시험이 그대로 돌린다).
 * 움직이는 동안 몇 초마다 잡은 위치를 거르고(부정확 · 튄 점), 곧은 구간의 가운데 점만 빼서 모아 두었다가 위치 보고에 실어 보낸다.
 * 신호가 끊긴 사이는 '끊김'(b=1)으로 표시한다 — 지도는 그 사이를 곧은 선으로 잇지 않는다(건물을 가로지르는 선 금지).
 * 통신이 안 되면 버리지 않고 들고 있다가 다음에 함께 보낸다.
 */
final class Track {
    static final long STILL_MS = 180000L;      // 이만큼 제자리면 '가만히 있음'
    static final double MOVE_M = 40.0;         // 기준점에서 이만큼(또는 오차의 1.2배) 벗어나면 움직이는 중
    static final float ACC_MAX = 40f;          // 이보다 부정확한 위치는 길에 쓰지 않는다
    static final double STEP_M = 8.0;          // 점 사이 최소 거리
    static final double EPS_M = 4.0;           // 이만큼 안에서 곧은 구간은 가운데 점을 뺀다
    static final double V_MAX = 100.0;         // 초속 100m(고속열차) 넘게 움직였으면 튄 점
    static final int KEEP = 3000;              // 들고 있는 점 한도(넘으면 오래된 것부터 버린다)
    static final int SEND = 300;               // 한 번에 보내는 점 한도(서버도 400 까지만 받는다)
    static final long OLD_MS = 24 * 3600000L;  // 하루 지난 점은 보내지 않는다

    static final class P {
        final double la, lo;
        final long t;
        boolean b;                             // 바로 앞 점과 이어지지 않는다

        P(double la, double lo, long t, boolean b) {
            this.la = la;
            this.lo = lo;
            this.t = t;
            this.b = b;
        }
    }

    private final ArrayList<P> buf = new ArrayList<P>();
    private double ancLa = Double.NaN, ancLo = Double.NaN;
    private long ancT = 0L;
    private boolean moving = false;
    private P seen = null, kept = null, rest = null;
    private int bad = 0;

    // ── s589: 실내에서 위치가 옆 건물로 튀면(와이파이 위치) 움직인 것으로 보고 집 둘레에 낙서 같은 길을 남겼다. 한 점이 아니라 '여러 점의 가운데'가 정말 옮겨 갔을 때만 움직임으로 친다 ──
    static final long MID_MS = 45000L;         // 가운데 값을 볼 동안
    static final double GO_M = 60.0;           // 머물던 자리에서 가운데 값이 이만큼 옮겨 가면 진짜 이동으로 확정 — 그때부터 길을 보낸다
    static final long TRY_MS = 90000L;         // 이만큼 지켜봐도 확정되지 않으면 도로 '가만히 있음'(GPS 를 쉬게 한다)
    static final double SAME_M = 30.0;         // 이 안에서 오가면 제자리

    private static final class Q {
        final double la, lo;
        final float acc;
        long t;

        Q(double la, double lo, float acc, long t) {
            this.la = la;
            this.lo = lo;
            this.acc = acc;
            this.t = t;
        }
    }

    private final ArrayList<Q> win = new ArrayList<Q>();       // 움직이는 중에 잡은 최근 3분의 위치
    private final ArrayList<Q> calm = new ArrayList<Q>();      // 가만히 있는 동안의 최근 위치 다섯 개 — 머무는 자리는 이것들의 가운데
    private boolean sure = true;               // 이번 이동이 확정됐다(아니면 길을 보내지 않고 들고 있는다)
    private long tryT = 0L;                    // 이번 이동을 의심하기 시작한 때
    private long holdT = 0L;                   // 확정될 때까지 보내지 않고 들고 있는 점의 첫 시각(머물던 자리 점까지)
    private double homeLa = Double.NaN, homeLo = Double.NaN;
    private Q prev = null, cur = null;          // 바로 앞 위치 · 방금 위치
    private Q far = null;                      // 방금 갑자기 멀리 뛴 위치 — 다음 위치도 그쪽이면 진짜로 본다

    private static double mid(ArrayList<Q> a, int from, boolean lat) {
        double[] v = new double[a.size() - from];
        for (int i = 0; i < v.length; i++) v[i] = lat ? a.get(from + i).la : a.get(from + i).lo;
        java.util.Arrays.sort(v);
        return v.length % 2 == 1 ? v[v.length / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    }

    /** 이동 시작(센서 또는 멀어진 위치) — 아직은 의심일 뿐이다. */
    private void suspect(long t) {
        if (moving) return;
        moving = true;
        sure = Double.isNaN(homeLa);            // 머물던 자리를 모르면(처음) 가를 기준이 없다 — 예전처럼 바로 기록
        tryT = t;
        holdT = t;
        win.clear();
    }

    /** 이동이 아니었다 — 이번에 남긴 점을 버리고 도로 가만히. */
    private void drop() {
        while (!buf.isEmpty() && buf.get(buf.size() - 1).t >= holdT) buf.remove(buf.size() - 1);
        kept = buf.isEmpty() ? null : buf.get(buf.size() - 1);
        moving = false;
        sure = true;
        win.clear();
    }

    private void calmAdd(Q q) {
        calm.add(q);
        while (calm.size() > 5) calm.remove(0);
        homeLa = mid(calm, 0, true);
        homeLo = mid(calm, 0, false);
    }

    /** 가만히 있음으로 바뀌었다: 지금 있는 자리를 새 '머무는 자리'로. */
    private void settle() {
        moving = false;
        int f = Math.max(0, win.size() - 12);
        if (win.size() - f >= 3) {
            Q z = win.get(win.size() - 1);
            homeLa = mid(win, f, true);
            homeLo = mid(win, f, false);
            calm.clear();
            calm.add(new Q(homeLa, homeLo, z.acc, z.t));
        }
        win.clear();
    }

    /** 최근 3분 동안 한자리에서 오갔을 뿐인가(열에 일곱이 가운데에서 SAME_M 안). 2분 반 넘게 · 여덟 점 넘게 모였을 때만 답한다. */
    private boolean still() {
        int n = win.size();
        if (n < 8 || win.get(n - 1).t - win.get(0).t < 150000L) return false;
        double a = mid(win, 0, true), o = mid(win, 0, false);
        float[] ac = new float[n];
        for (int i = 0; i < n; i++) ac[i] = win.get(i).acc;
        java.util.Arrays.sort(ac);
        double lim = Math.max(SAME_M, Math.min(45.0, 1.3 * ac[n / 2]));
        int in = 0;
        for (int i = 0; i < n; i++) if (dist(a, o, win.get(i).la, win.get(i).lo) <= lim) in++;
        return in * 10 >= n * 7;
    }

    /** 폰 시계가 바뀌었다(자동으로 맞춰짐 · 시간대 아님): 들고 있던 시각을 같은 만큼 옮긴다 — 전에는 시계가 뒤로 가면 그만큼의 시간이 지날 때까지 길이 남지 않았다. */
    synchronized void shift(long by) {
        if (by == 0L) return;
        ArrayList<P> n = new ArrayList<P>();
        for (P p : buf) n.add(new P(p.la, p.lo, p.t + by, p.b));
        buf.clear();
        buf.addAll(n);
        kept = kept == null ? null : new P(kept.la, kept.lo, kept.t + by, kept.b);
        seen = seen == null ? null : new P(seen.la, seen.lo, seen.t + by, seen.b);
        rest = rest == null ? null : new P(rest.la, rest.lo, rest.t + by, rest.b);
        for (Q q : win) q.t += by;
        for (Q q : calm) q.t += by;
        if (far != null) far.t += by;
        ArrayList<P> m = new ArrayList<P>();
        for (P p : raw) m.add(new P(p.la, p.lo, p.t + by, p.b));
        raw.clear();
        raw.addAll(m);
        if (prev != null) prev.t += by;
        if (cur != null) cur.t += by;
        ancT += by;
        tryT += by;
        holdT += by;
    }

    /** 가족에게 보낼 '지금 위치': 가만히 있다가 한 번에 멀리 뛴 위치는 다음 위치가 그쪽임을 확인해 줄 때까지 머물던 자리로 대신한다(집에 있는데 '집에서 멀어졌어요' 가 가던 일). 그대로 쓰면 null. */
    synchronized double[] steady(double la, double lo, long t) {
        if (Double.isNaN(homeLa) || (moving && sure)) {
            far = null;
            return null;
        }
        double d = dist(homeLa, homeLo, la, lo);
        if (d < MOVE_M) {
            far = null;
            return null;
        }
        if (far != null && t - far.t < 10 * 60000L && t > far.t) return null;      // 두 번째도 멀다 — 진짜
        Q z = prev;
        if (z != null && t - z.t <= 15000L && dist(z.la, z.lo, la, lo) <= 4.0 * Math.max(1.0, (t - z.t) / 1000.0) + 10) return null;      // 걸어서 조금씩 멀어진 것
        far = new Q(la, lo, 0f, t);
        return new double[] {homeLa, homeLo};
    }

    static double dist(double a1, double o1, double a2, double o2) {
        double r = 6371000.0, p1 = Math.toRadians(a1), p2 = Math.toRadians(a2), dp = p2 - p1, dl = Math.toRadians(o2 - o1);
        double h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * r * Math.asin(Math.min(1.0, Math.sqrt(h)));
    }

    synchronized boolean moving(long now) {
        if (moving && now - ancT > STILL_MS) {
            if (sure) settle();
            else drop();
        }
        return moving;
    }

    /** 걷기 시작했다고 센서가 알려 줬다 — 다음 위치를 기다리지 않고 촘촘히 잡기 시작한다(제자리면 3분 뒤 저절로 풀린다). */
    synchronized void kick(long now) {
        suspect(now);
        ancT = now;
    }

    /** 위치 하나를 받는다. */
    synchronized void add(double la, double lo, float acc, long t) {
        if (Double.isNaN(la) || Double.isNaN(lo) || (seen != null && t <= seen.t)) return;
        if (acc <= 150f) {
            Q q = new Q(la, lo, acc, t);
            prev = cur;
            cur = q;
            if (!moving) {
                if (!Double.isNaN(homeLa) && dist(homeLa, homeLo, la, lo) >= Math.max(MOVE_M, 1.2 * acc)) {      // 멀어졌다 — 촘촘히 잡으며 진짜인지 본다
                    suspect(t);
                    ancT = t;
                } else calmAdd(q);
            }
            if (moving) {
                win.add(q);
                while (win.size() > 1 && t - win.get(0).t > STILL_MS) win.remove(0);
                int f = win.size() - 1;
                while (f > 0 && t - win.get(f - 1).t <= MID_MS) f--;
                double ma = mid(win, f, true), mo = mid(win, f, false);
                if (Double.isNaN(ancLa) || dist(ancLa, ancLo, ma, mo) >= MOVE_M) {
                    ancLa = ma;
                    ancLo = mo;
                    ancT = t;
                }
                if (!sure) {
                    if (win.size() - f >= 6 && dist(homeLa, homeLo, ma, mo) >= GO_M) sure = true;          // 여섯 점(약 30초)의 가운데가 옮겨 갔다
                    else if (t - tryT > TRY_MS && win.size() >= 5 && dist(homeLa, homeLo, ma, mo) < SAME_M) drop();
                }
                if (moving && (t - ancT > STILL_MS || (sure && still()))) {
                    if (sure) settle();
                    else drop();
                }
            } else {
                ancLa = homeLa;
                ancLo = homeLo;
                ancT = t;
            }
        } else if (moving && t - ancT > STILL_MS) {
            if (sure) settle();
            else drop();
        }
        if (acc > ACC_MAX) return;
        P p = new P(la, lo, t, false);
        if (seen != null) {
            double d = dist(seen.la, seen.lo, la, lo);
            long dt = Math.max(1L, t - seen.t);
            if (d > 150 && d * 1000.0 / dt > V_MAX && ++bad < 3) return;          // 순간이동 — 세 번 이어지면 진짜로 보고 끊어서 새로 시작
            if (bad >= 3 || (dt > 30000L && d > 50) || (dt > 15000L && d > 150)) p.b = true;
        } else {
            p.b = true;
        }
        bad = 0;
        seen = p;
        p = smooth(p);
        la = p.la;
        lo = p.lo;
        if (!moving) {                                                           // 가만히 있는 동안은 흔들림을 길로 남기지 않는다(마지막 자리만 기억)
            rest = Double.isNaN(homeLa) || acc <= 12f && dist(homeLa, homeLo, la, lo) < SAME_M ? p : new P(homeLa, homeLo, t, p.b);      // 튄 자리가 아니라 머무는 자리에서 출발한다
            return;
        }
        if (rest != null) {                                                      // 움직이기 시작 — 머물던 자리부터 잇는다(가까울 때만)
            P r = rest;
            rest = null;
            boolean near = kept != null && !r.b && dist(kept.la, kept.lo, r.la, r.lo) <= 60;
            if (kept == null || dist(kept.la, kept.lo, r.la, r.lo) >= STEP_M) {
                if (!sure) holdT = Math.min(holdT, r.t);
                push(new P(r.la, r.lo, r.t, !near));
            }
            p.b = dist(r.la, r.lo, la, lo) > 80;
        }
        if (kept != null && !p.b && dist(kept.la, kept.lo, la, lo) < Math.max(STEP_M, 0.5 * acc)) return;
        push(p);
    }

    private final ArrayList<P> raw = new ArrayList<P>();       // 이어진 최근 위치 다섯 개까지

    /** s589: 걷는 속도에서는 5초 사이 움직인 거리보다 GPS 흔들림이 커서 길이 톱니처럼 되고 거리가 부풀었다(600m 를 걸었는데 1km). 최근 몇 점의 평균으로 편다 — 빨리 움직일 때(점 사이 20m 넘음)는 모퉁이가 깎이므로 그대로 둔다. */
    private P smooth(P p) {
        if (p.b || (!raw.isEmpty() && p.t - raw.get(raw.size() - 1).t > 15000L)) raw.clear();
        raw.add(p);
        while (raw.size() > 5) raw.remove(0);
        int n = raw.size();
        if (n < 3 || !moving) return p;
        double far = dist(raw.get(0).la, raw.get(0).lo, p.la, p.lo) / (n - 1);          // 점 사이 평균 간격
        if (far >= 20) return p;
        int f = far < 10 ? 0 : n - 3;
        ArrayList<Q> q = new ArrayList<Q>();
        for (int i = f; i < n; i++) q.add(new Q(raw.get(i).la, raw.get(i).lo, 0f, raw.get(i).t));
        double ma = mid(q, 0, true), mo = mid(q, 0, false), la = 0, lo = 0;
        int c = 0;
        long dt = 0L;
        for (Q x : q) {
            if (dist(ma, mo, x.la, x.lo) > 25) continue;                          // 그 가운데 튄 점은 평균에 넣지 않는다
            la += x.la;
            lo += x.lo;
            dt += p.t - x.t;
            c++;
        }
        return c == 0 ? p : new P(la / c, lo / c, Math.max(Math.max(tryT, kept == null ? 0L : kept.t + 1L), p.t - dt / c), p.b);
    }

    private void push(P p0) {
        P p = new P(Math.round(p0.la * 1e5) / 1e5, Math.round(p0.lo * 1e5) / 1e5, p0.t, p0.b);      // 보내는 자릿수(약 1m)로 맞춰 둔다 — 저장했다 되살려도 같다
        int n = buf.size();
        if (n >= 2 && !p.b && !buf.get(n - 1).b) {                                // 한 점만 옆으로 튀었다 돌아왔다(건물 반사) — 그 점을 뺀다
            P a = buf.get(n - 2), m = buf.get(n - 1);
            double am = dist(a.la, a.lo, m.la, m.lo), mp = dist(m.la, m.lo, p.la, p.lo), ap = dist(a.la, a.lo, p.la, p.lo);
            if (am > 30 && mp > 30 && ap < 0.35 * Math.min(am, mp) && p.t - a.t <= 20000L) buf.remove(n - 1);
        }
        buf.add(p);
        kept = p;
        if (buf.size() > KEEP) {
            buf.remove(0);
            buf.get(0).b = true;
        }
    }

    synchronized int size() {
        return buf.size();
    }

    /** t 뒤에 보낼 점이 몇 개 남았나(서버가 '다 왔다'를 아는 데 쓴다). */
    synchronized int left(long t) {
        int n = 0;
        for (P p : buf) if (p.t > t && (sure || p.t < holdT)) n++;
        return n;
    }

    /** 이동이 확정됐나(의심만 하는 동안은 false). */
    synchronized boolean sure() {
        return sure;
    }

    synchronized void clear() {
        win.clear();
        raw.clear();
        sure = true;
        buf.clear();
        kept = null;
        rest = null;
        seen = null;
    }

    /** 보낼 점들(간추린 것). 보낸 뒤 서버가 받았으면 sent(마지막 시각)로 비운다. */
    synchronized List<P> take(long now) {
        while (!buf.isEmpty() && now - buf.get(0).t > OLD_MS) {
            buf.remove(0);
            if (!buf.isEmpty()) buf.get(0).b = true;
        }
        int n = Math.min(buf.size(), SEND);
        while (!sure && n > 0 && buf.get(n - 1).t >= holdT) n--;                   // 아직 진짜 이동인지 모르는 점은 들고 있는다
        return thin(new ArrayList<P>(buf.subList(0, n)), EPS_M);
    }

    synchronized void sent(long lastT) {
        while (!buf.isEmpty() && buf.get(0).t <= lastT) buf.remove(0);
    }

    static String json(List<P> ps) {
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < ps.size(); i++) {
            P p = ps.get(i);
            if (i > 0) s.append(',');
            s.append('[').append(Math.round(p.la * 1e5) / 1e5).append(',').append(Math.round(p.lo * 1e5) / 1e5).append(',').append(p.t).append(',').append(p.b ? 1 : 0).append(']');
        }
        return s.append(']').toString();
    }

    /** 앱이 꺼져도 못 보낸 점을 잃지 않게 저장했다가 되살린다. */
    synchronized String save() {
        return buf.isEmpty() ? "" : json(buf);
    }

    synchronized void restore(String s) {
        if (s == null || s.length() < 5 || !buf.isEmpty()) return;
        for (String r : s.substring(2, s.length() - 2).split("\\],\\[")) {
            String[] f = r.split(",");
            if (f.length != 4) continue;
            try {
                buf.add(new P(Double.parseDouble(f[0]), Double.parseDouble(f[1]), Long.parseLong(f[2]), "1".equals(f[3])));
            } catch (NumberFormatException e) {
                // 깨진 줄은 건너뛴다
            }
        }
        if (!buf.isEmpty()) {
            kept = buf.get(buf.size() - 1);
            seen = kept;
        }
    }

    /** 곧은 구간의 가운데 점 빼기(Douglas-Peucker). 끊긴 곳 · 머문 곳의 양쪽 점은 늘 남긴다. */
    static List<P> thin(List<P> in, double eps) {
        int n = in.size();
        if (n < 3) return in;
        boolean[] keep = new boolean[n];
        int s = 0;
        for (int i = 1; i <= n; i++) {
            if (i == n || in.get(i).b || in.get(i).t - in.get(i - 1).t > 120000L) {      // s589: 머물렀던 자리(2분 넘게 빈 곳)의 양쪽도 남긴다 — 곧은 길 위에서 쉬었다 가면 머문 자리가 통째로 빠졌다
                keep[s] = true;
                keep[i - 1] = true;
                split(in, s, i - 1, eps, keep);
                s = i;
            }
        }
        ArrayList<P> out = new ArrayList<P>();
        for (int i = 0; i < n; i++) if (keep[i]) out.add(in.get(i));
        return out;
    }

    private static void split(List<P> in, int a, int b, double eps, boolean[] keep) {
        if (b - a < 2) return;
        double k = 111320.0, c = Math.cos(Math.toRadians(in.get(a).la)), ax = in.get(a).lo * k * c, ay = in.get(a).la * k;
        double dx = in.get(b).lo * k * c - ax, dy = in.get(b).la * k - ay, l2 = dx * dx + dy * dy, bd = eps;
        int bi = -1;
        for (int i = a + 1; i < b; i++) {
            double x = in.get(i).lo * k * c - ax, y = in.get(i).la * k - ay, u = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, (x * dx + y * dy) / l2)), d = Math.hypot(x - u * dx, y - u * dy);
            if (d > bd) {
                bd = d;
                bi = i;
            }
        }
        if (bi < 0) return;
        keep[bi] = true;
        split(in, a, bi, eps, keep);
        split(in, bi, b, eps, keep);
    }
}
