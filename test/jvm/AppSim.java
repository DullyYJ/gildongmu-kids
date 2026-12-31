package com.dullyyj.kids;

import java.util.*;

/**
 * s589 앱의 위치 서비스 + Track(실제 코드) 흉내: 매초의 진짜 위치를 넣고, 앱이 서버에 보낼 요청(/c/loc)을 한 줄씩 찍는다.
 * 각본: stay 초 | go x y 초속 | off · on(인터넷) | jump 확률%(실내에서 65m 옆으로 튀는 위치) | clock 초(폰 시계를 그만큼 바꾼다)
 */
public class AppSim {
    static final double M = 1 / 111320.0, C = Math.cos(Math.toRadians(37.5));

    static double[] ll(double x, double y) { return new double[] {37.5 + y * M, 127 + x * M / C}; }

    public static void main(String[] a) {
        long T = Long.parseLong(a[0]);
        Random r = new Random(a.length > 2 ? Long.parseLong(a[2]) : 5);
        List<double[]> pos = new ArrayList<>();
        Scanner s = new Scanner(a[1]);
        double x = 0, y = 0;
        int off = 0, jump = 0, clk = 0;
        while (s.hasNext()) {
            String c = s.next();
            if (c.equals("off")) off = 1;
            else if (c.equals("on")) off = 0;
            else if (c.equals("jump")) jump = s.nextInt();
            else if (c.equals("clock")) clk += s.nextInt();
            else if (c.equals("stay")) { int n = s.nextInt(); for (int i = 0; i < n; i++) pos.add(new double[] {x, y, off, jump, 0, clk}); }
            else if (c.equals("go")) {
                double tx = s.nextDouble(), ty = s.nextDouble(), v = s.nextDouble(), L = Math.hypot(tx - x, ty - y);
                int n = (int) Math.ceil(L / v);
                double sx = x, sy = y;
                for (int i = 1; i <= n; i++) { double u = Math.min(1, i * v / L); pos.add(new double[] {sx + (tx - sx) * u, sy + (ty - sy) * u, off, jump, 1, clk}); }
                x = tx;
                y = ty;
            }
        }
        Track k = new Track();
        long lastFix = -9999999, lastCb = -9999999, lastSent = -9999999, mvs = 0;
        List<double[]> batch = new ArrayList<>();
        int walk = 0, posts = 0, fail = 0;
        double lastClk = 0;
        StringBuilder o = new StringBuilder();
        for (int i = 0; i < pos.size(); i++) {
            double[] p = pos.get(i);
            long real = T + i * 1000L, now = real + (long) p[5] * 1000L;                      // real = 진짜 시각(서버) · now = 폰 시계
            boolean mv = k.moving(now);
            if (!mv && p[4] == 1) { if (++walk == 12) { k.kick(now); mv = true; } } else walk = 0;      // 걷기 센서는 10초쯤 걸어야 울린다
            if (mv) mvs++;
            long iv = mv ? 5000 : 300000, bt = mv ? (k.sure() ? 60000 : 15000) : 0;
            if (real - lastFix >= iv) {
                lastFix = real;
                boolean j = r.nextDouble() * 100 < p[3];
                double sd = p[3] > 0 ? 9 : p[4] == 1 ? 4 : 5, acc = j ? 28 : p[3] > 0 ? 16 : 10;
                double[] q = ll(p[0] + (j ? 60 : 0) + r.nextGaussian() * sd, p[1] + (j ? 25 : 0) + r.nextGaussian() * sd);
                batch.add(new double[] {q[0], q[1], acc, real});
            }
            if (batch.isEmpty() || real - lastCb < bt) continue;
            lastCb = real;
            if (p[5] != lastClk) { k.shift((long) (p[5] - lastClk) * 1000L); lastClk = p[5]; }
            for (double[] q : batch) k.add(q[0], q[1], (float) q[2], (long) q[3] + (long) p[5] * 1000L);
            double[] l = batch.get(batch.size() - 1).clone();
            batch.clear();
            double[] h = k.steady(l[0], l[1], now);
            if (h != null) { l[0] = h[0]; l[1] = h[1]; }
            if (real - lastSent < (k.moving(now) ? 52000 : 15000)) continue;
            lastSent = real;
            posts++;
            if (p[2] == 1) { fail++; k.take(now); continue; }
            for (int n = 0; n < 12; n++) {
                List<Track.P> tr = k.take(now);
                long lt = tr.isEmpty() ? 0 : tr.get(tr.size() - 1).t;
                int left = tr.isEmpty() ? 0 : k.left(lt);
                o.append("P ").append(real).append(' ').append(l[0]).append(' ').append(l[1]).append(' ').append(l[2]).append(' ').append(now).append(' ').append(left).append(' ').append(Track.json(tr)).append('\n');
                if (!tr.isEmpty()) k.sent(lt);
                if (left == 0) break;
            }
        }
        System.out.print(o);
        System.out.println("S " + mvs + " " + posts + " " + fail + " " + k.size());
    }
}
