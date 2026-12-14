package com.dullyyj.subway;

import android.app.Activity;
import android.content.Context;
import android.graphics.Typeface;
import android.location.Location;
import android.widget.FrameLayout;

/**
 * 길동무 코드 가운데 패키지 밖에서 못 쓰는 것(정류장 벡터 지도 VecMap · 현재 위치 LocFused)을 패밀리 코드에 내어 주는 얇은 다리.
 * 일은 전부 길동무 것이 한다 — 여기서는 부르는 것만 넘긴다. (이 파일만 패밀리 것이고, 같은 패키지의 다른 파일은 빌드 때 길동무에서 가져온다.)
 */
public final class KidsBridge {
    private KidsBridge() {
    }

    /** 화면 글꼴(ScreenView 와 같은 Noto Sans KR). */
    public static Typeface face(boolean bold) {
        return ScreenView.face(bold);
    }

    public interface Fix {
        void fix(Location l);

        void fail();
    }

    /** 정류장 지도(길동무 VecMap): holder 안의 화면 글 위에 지도를 얹는다. 못 만들면 화면 글의 타일 그림이 그대로 보인다. */
    public static final class StopMap {
        private final VecMap v;

        public StopMap(Activity a, FrameLayout holder, ScreenView sv, float dpr) {
            v = new VecMap(a, holder, sv, dpr);
            sv.setVecHost(v);
        }

        public void start() {
            v.onStart();
            v.onResume();
        }

        public void stop() {
            v.onPause();
            v.onStop();
        }

        public void destroy() {
            v.onDestroy();
        }
    }

    /** 현재 위치(길동무 LocFused): 권한은 부르는 쪽이 이미 확인한다. */
    public static final class Loc {
        private final LocFused f;

        public Loc(Context c) {
            f = new LocFused(c);
        }

        public void lastKnown(long maxAgeMs, final Fix cb) {
            f.lastKnown(maxAgeMs, wrap(cb));
        }

        public void current(long fastMs, long totalMs, final Fix cb) {
            f.current(fastMs, totalMs, wrap(cb));
        }

        public void cancel() {
            f.cancelAll();
        }

        private static LocFused.Cb wrap(final Fix cb) {
            return new LocFused.Cb() {
                @Override
                public void fix(Location l) {
                    cb.fix(l);
                }

                @Override
                public void fail() {
                    cb.fail();
                }
            };
        }
    }
}
