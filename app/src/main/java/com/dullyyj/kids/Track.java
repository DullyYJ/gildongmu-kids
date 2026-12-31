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

    static double dist(double a1, double o1, double a2, double o2) {
        double r = 6371000.0, p1 = Math.toRadians(a1), p2 = Math.toRadians(a2), dp = p2 - p1, dl = Math.toRadians(o2 - o1);
        double h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * r * Math.asin(Math.min(1.0, Math.sqrt(h)));
    }

    synchronized boolean moving(long now) {
        if (moving && now - ancT > STILL_MS) moving = false;
        return moving;
    }

    /** 걷기 시작했다고 센서가 알려 줬다 — 다음 위치를 기다리지 않고 촘촘히 잡기 시작한다(제자리면 3분 뒤 저절로 풀린다). */
    synchronized void kick(long now) {
        moving = true;
        ancT = now;
    }

    /** 위치 하나를 받는다. */
    synchronized void add(double la, double lo, float acc, long t) {
        if (Double.isNaN(la) || Double.isNaN(lo) || (seen != null && t <= seen.t)) return;
        if (Double.isNaN(ancLa)) {
            ancLa = la;
            ancLo = lo;
            if (!moving) ancT = t;
        } else if (acc <= 150f && dist(ancLa, ancLo, la, lo) >= Math.max(MOVE_M, 1.2 * acc)) {
            ancLa = la;
            ancLo = lo;
            ancT = t;
            moving = true;
        } else if (t - ancT > STILL_MS) {
            moving = false;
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
        if (!moving) {                                                           // 가만히 있는 동안은 흔들림을 길로 남기지 않는다(마지막 자리만 기억)
            rest = p;
            return;
        }
        if (rest != null) {                                                      // 움직이기 시작 — 머물던 자리부터 잇는다(가까울 때만)
            P r = rest;
            rest = null;
            boolean near = kept != null && !r.b && dist(kept.la, kept.lo, r.la, r.lo) <= 60;
            if (kept == null || dist(kept.la, kept.lo, r.la, r.lo) >= STEP_M) push(new P(r.la, r.lo, r.t, !near));
            p.b = dist(r.la, r.lo, la, lo) > 80;
        }
        if (kept != null && !p.b && dist(kept.la, kept.lo, la, lo) < Math.max(STEP_M, 0.5 * acc)) return;
        push(p);
    }

    private void push(P p) {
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

    synchronized void clear() {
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

    /** 곧은 구간의 가운데 점 빼기(Douglas-Peucker). 끊긴 곳의 양쪽 점은 늘 남긴다. */
    static List<P> thin(List<P> in, double eps) {
        int n = in.size();
        if (n < 3) return in;
        boolean[] keep = new boolean[n];
        int s = 0;
        for (int i = 1; i <= n; i++) {
            if (i == n || in.get(i).b) {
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
