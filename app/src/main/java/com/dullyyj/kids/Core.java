package com.dullyyj.kids;

import android.content.Context;

/** 앱 전체가 함께 쓰는 단일 객체들. */
final class Core {
    static Store store;
    static Engine engine;
    static Sheets sheets;
    static Context app;          // s543: 위치 권한을 보려고(엔진 글이 '켜 주세요' 와 '찾는 중' 을 가른다)

    private Core() {}

    /** s543: 위치 권한이 하나도 없다(엔진은 안드로이드를 모르므로 여기서 본다). */
    static boolean noLocPerm() {
        Context c = app;
        return c != null && c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED
                && c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    static synchronized void init(Context app) {
        if (store != null) return;
        Core.app = app.getApplicationContext() != null ? app.getApplicationContext() : app;
        store = new Store(app);
        engine = new Engine(store);
        sheets = new Sheets(app);
    }
}
