package com.dullyyj.kids;

import java.util.*;

/** s587 Track 시험: 실제 길 모양(ㄱ자 · 돌아오기 · 버스 · 지하)을 5초 GPS 로 걸려 보고, 보낸 묶음을 한 줄씩 JSON 으로 찍는다(노드 시험이 서버에 넣는다). */
public class TrackSim {
    static int ok = 0, bad = 0;
    static final double M = 1 / 111320.0, C = Math.cos(Math.toRadians(37.5));
    static void chk(boolean c, String m) { if (c) ok++; else bad++; System.out.println((c ? "  ok   " : "  FAIL ") + m); }
    static double[] at(double x, double y) { return new double[] {37.5 + y * M, 127 + x * M / C}; }
    /** 꺾은선 위를 v(m/s)로 step 초마다 — 잡음 sd(m) */
    static List<double[]> walk(double[][] way, double v, double step, double sd, Random r) {
        List<double[]> o = new ArrayList<>(); double left = 0;
        for (int i = 1; i < way.length; i++) {
            double dx = way[i][0] - way[i - 1][0], dy = way[i][1] - way[i - 1][1], L = Math.hypot(dx, dy), s = left;
            for (; s < L; s += v * step) o.add(new double[] {way[i - 1][0] + dx * s / L + r.nextGaussian() * sd, way[i - 1][1] + dy * s / L + r.nextGaussian() * sd});
            left = s - L;
        }
        return o;
    }
    static double off(double x, double y, double[][] way) {
        double b = 1e9;
        for (int i = 1; i < way.length; i++) { double dx = way[i][0] - way[i - 1][0], dy = way[i][1] - way[i - 1][1], l = dx * dx + dy * dy, u = Math.max(0, Math.min(1, ((x - way[i - 1][0]) * dx + (y - way[i - 1][1]) * dy) / l)); b = Math.min(b, Math.hypot(x - way[i - 1][0] - u * dx, y - way[i - 1][1] - u * dy)); }
        return b;
    }
    /** 이어진 선 위 모든 자리(5m 간격)가 실제 길에서 얼마나 벗어나나 */
    static double worst(List<Track.P> ps, double[][] way) {
        double w = 0;
        for (int i = 1; i < ps.size(); i++) { if (ps.get(i).b) continue; Track.P a = ps.get(i - 1), b = ps.get(i); double d = Track.dist(a.la, a.lo, b.la, b.lo); int n = (int) (d / 5) + 1; for (int k = 0; k <= n; k++) { double la = a.la + (b.la - a.la) * k / n, lo = a.lo + (b.lo - a.lo) * k / n; w = Math.max(w, off((lo - 127) * C / M, (la - 37.5) / M, way)); } }
        return w;
    }
    static int brk(List<Track.P> ps) { int n = 0; for (int i = 1; i < ps.size(); i++) if (ps.get(i).b) n++; return n; }

    public static void main(String[] a) {
        Random r = new Random(7);
        long T = Long.parseLong(a.length > 0 ? a[0] : "1000000000000"), t = T;
        double[][] way = {{0, 0}, {0, 400}, {300, 400}, {300, 900}, {-200, 900}};
        Track k = new Track();
        double[] p = at(0, 0);
        k.add(p[0], p[1], 10, t); t += 300000;
        k.add(p[0], p[1], 12, t);
        chk(!k.moving(t) && k.size() == 0, "가만히 있으면 길을 남기지 않는다");
        t += 60000; k.kick(t);
        chk(k.moving(t), "걷기 센서가 울리면 바로 촘촘히");
        List<Track.P> all = new ArrayList<>(); int i = 0, posts = 0; StringBuilder out = new StringBuilder();
        for (double[] q : walk(way, 1.3, 5, 3, r)) {
            t += 5000; p = at(q[0], q[1]); k.add(p[0], p[1], 8, t);
            if (++i % 12 == 0) { List<Track.P> s = k.take(t); if (!s.isEmpty()) { all.addAll(s); out.append("BATCH walk ").append(t).append(' ').append(Track.json(s)).append('\n'); k.sent(s.get(s.size() - 1).t); posts++; } }
        }
        List<Track.P> s = k.take(t); all.addAll(s); if (!s.isEmpty()) { out.append("BATCH walk ").append(t).append(' ').append(Track.json(s)).append('\n'); k.sent(s.get(s.size() - 1).t); }
        double w = worst(all, way);
        chk(w < 15 && brk(all) == 0, "ㄱ자로 1.7km 걸은 길: 실제 길에서 가장 멀리 " + Math.round(w) + "m · 끊김 0 · 점 " + all.size() + "개 · 보고 " + posts + "번");
        chk(k.size() == 0, "보낸 점은 비운다");

        Track g = new Track(); t = T; g.kick(t);                                 // 같은 길로 갔다가 돌아오기
        double[][] back = {{0, 0}, {0, 500}, {0, 10}};
        for (double[] q : walk(back, 1.3, 5, 0, r)) { t += 5000; p = at(q[0], q[1]); g.add(p[0], p[1], 5, t); }
        s = g.take(t); double far = 0; for (Track.P q : s) far = Math.max(far, (q.la - 37.5) / M);
        chk(far > 480, "같은 길로 갔다 돌아와도 끝까지 남는다(" + Math.round(far) + "m)");

        Track u = new Track(); t = T; u.kick(t);                                 // 지하철: 8분 동안 위치 없음, 5km 뒤 다시
        for (double[] q : walk(new double[][] {{0, 0}, {0, 300}}, 1.3, 5, 2, r)) { t += 5000; p = at(q[0], q[1]); u.add(p[0], p[1], 9, t); }
        for (int n = 0; n < 8; n++) { t += 60000; p = at(900 + n * 100, 900); u.add(p[0], p[1], 800, t); }         // 부정확한 기지국 위치
        for (double[] q : walk(new double[][] {{4000, 3000}, {4000, 3300}}, 1.3, 5, 2, r)) { t += 5000; p = at(q[0], q[1]); u.add(p[0], p[1], 9, t); }
        s = u.take(t);
        double jump = 0; for (int n = 1; n < s.size(); n++) if (!s.get(n).b) jump = Math.max(jump, Track.dist(s.get(n - 1).la, s.get(n - 1).lo, s.get(n).la, s.get(n).lo));
        chk(brk(s) == 1 && jump < 320, "지하 구간은 끊고 잇지 않는다(끊김 " + brk(s) + " · 이은 선 가장 긴 것 " + Math.round(jump) + "m)");
        for (int n = 0; n < s.size(); n += 100) out.append("BATCH sub ").append(t).append(' ').append(Track.json(s.subList(n, Math.min(s.size(), n + 100)))).append('\n');

        Track v = new Track(); t = T; v.kick(t); double[][] bus = {{0, 0}, {0, 2000}, {1500, 2000}, {1500, 4000}};          // 버스 50km/h
        for (double[] q : walk(bus, 14, 5, 4, r)) { t += 5000; p = at(q[0], q[1]); v.add(p[0], p[1], 10, t); }
        s = v.take(t); chk(worst(s, bus) < 40 && brk(s) == 0, "버스(50km/h)도 모퉁이를 가로지르지 않는다(가장 멀리 " + Math.round(worst(s, bus)) + "m)");

        Track j = new Track(); t = T; j.kick(t);                                 // 건물 반사로 한 점만 120m 튐 · 순간이동
        for (int n = 0; n < 40; n++) { t += 5000; p = n == 20 ? at(120, n * 6.5) : n == 30 ? at(5000, 0) : at(0, n * 6.5); j.add(p[0], p[1], 12, t); }
        s = j.take(t); double side = 0; for (Track.P q : s) side = Math.max(side, Math.abs((q.lo - 127) * C / M));
        chk(side < 5, "튄 점은 뺀다(옆으로 " + Math.round(side) + "m)");
        chk(!j.moving(t + Track.STILL_MS + 1), "3분 제자리면 가만히 있음으로");

        Track o = new Track(); t = T; o.kick(t);                                 // 통신이 끊긴 채 앱이 꺼져도 이어진다
        for (double[] q : walk(way, 1.3, 5, 0, r)) { t += 5000; p = at(q[0], q[1]); o.add(p[0], p[1], 5, t); }
        Track o2 = new Track(); o2.restore(o.save());
        chk(o2.size() == o.size() && o2.size() > 50 && Track.json(o2.take(t)).equals(Track.json(o.take(t))), "못 보낸 길은 저장했다 그대로 되살린다(" + o2.size() + "점)");
        o2.restore("[[깨진"); Track o3 = new Track(); o3.restore("[[x,y],[1]]"); chk(o3.size() == 0, "깨진 저장 글은 무시한다");
        Track h = new Track(); t = T; h.kick(t); for (int n = 0; n < 4000; n++) { t += 5000; h.kick(t); p = at(0, n * 10); h.add(p[0], p[1], 5, t); }
        chk(h.size() <= Track.KEEP && h.take(t).size() <= Track.SEND, "들고 있는 양에 한도가 있다(" + h.size() + ")");
        System.out.print(out);
        System.out.println(ok + " 통과, " + bad + " 실패");
        System.exit(bad == 0 ? 0 : 1);
    }
}
