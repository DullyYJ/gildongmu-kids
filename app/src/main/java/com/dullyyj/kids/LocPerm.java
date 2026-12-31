package com.dullyyj.kids;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;

/**
 * 폰의 위치 상태를 읽어 엔진에 넘긴다(s588) — 권한이 꺼지면 위치가 조용히 끊기기만 하고 아무도 까닭을 몰랐다.
 * 빈 글 = 괜찮음 · no 권한 꺼짐 · crs 대략적인 위치만 · bg 앱 사용 중에만 · gps 폰 위치 기능 꺼짐. 무엇을 보여 줄지는 엔진과 서버가 정한다.
 */
final class LocPerm {
    private LocPerm() {
    }

    static String state(Context c) {
        try {
            if (c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED)
                return c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ? "crs" : "no";
            if (!gpsOn(c)) return "gps";
            if (Build.VERSION.SDK_INT >= 29 && c.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) return "bg";
            return "";
        } catch (Throwable t) {
            return "";                                      // 못 읽으면 괜한 안내를 띄우지 않는다
        }
    }

    private static boolean gpsOn(Context c) {
        LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        if (m == null) return true;
        if (Build.VERSION.SDK_INT >= 28) return m.isLocationEnabled();
        return m.isProviderEnabled(LocationManager.GPS_PROVIDER) || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    /** 지금 상태를 엔진에 넘긴다(바뀐 때만 서버에도 알린다). */
    static void tell(Context c) {
        try {
            if (c != null && Core.engine != null) Core.engine.setPerm(state(c));
        } catch (Throwable t) {
            // 상태를 못 읽어도 앱은 계속 쓴다
        }
    }
}
