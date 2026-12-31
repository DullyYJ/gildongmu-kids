package com.dullyyj.kids;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Build;
import android.os.HandlerThread;
import android.os.IBinder;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

/** 위치 공유: 앞쪽 서비스 + FusedLocationProvider. 전송 주기는 엔진이 정한다. 위치를 읽는 일은 전부 백그라운드 스레드에서 한다. */
public class LocationService extends Service {
    private FusedLocationProviderClient client;
    private LocationCallback cb;
    private HandlerThread ht;
    private long curIv = 0L, curBt = 0L;
    private android.os.Handler h;
    private android.hardware.SensorManager sm;
    private android.hardware.TriggerEventListener walk;       // s587: 걷기 시작 센서(배터리를 거의 쓰지 않는다)

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        Core.init(getApplicationContext());
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("loc", "위치 공유", NotificationManager.IMPORTANCE_LOW));
        lastWatched = Core.engine.watched();
        Notification n = note(lastWatched);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(11, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(11, n);
            }
        } catch (Throwable t) {
            // 안드로이드 12+ 는 앱이 뒤에 있을 때(시스템이 서비스를 다시 살릴 때 등) 앞쪽 서비스를 못 켜게 막고, 14+ 는 위치 권한이 없어도 막는다. 앱이 죽지 않게 조용히 멈춘다 — 앱을 열면 다시 켠다.
            tellStop(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            nm.cancel(STOP_TAG, 1);                                  // 다시 켜졌다 — 멈춤 알림을 거둔다
        } catch (Throwable ignored) {
            // 알림을 못 거둬도 계속
        }
        if (Core.engine.locOn() && !"1".equals(Core.store.get("trkn", "0"))) {      // s587: 예전에 동의한 사람에게 한 번 알린다 — 기록하는 방식이 바뀌었다
            Core.store.put("trkn", "1");
            Push.show(this, "길동무 패밀리", "이제 움직이는 동안 지나간 길을 더 촘촘히 기록해 가족에게 보여 줘요. 설정에서 언제든 끌 수 있어요", "trkn");
        }
        if (cb != null) request();                                  // 이미 돌고 있으면 주기만 새로 건다(부모가 보기 시작했을 때 빠른 주기로)
        else begin();
        return START_STICKY;
    }

    private boolean lastWatched = false;
    private static long clockOff = 0L;                          // 시계 − 켜진 뒤 흐른 시간. 갑자기 달라지면 시계가 바뀐 것

    /** 상태 표시줄 알림 — 부모님이 보는 동안은 그렇다고 알려 준다. */
    private Notification note(boolean watched) {
        return new Notification.Builder(this, "loc")
                .setSmallIcon(R.drawable.ic_stat_pin)
                .setContentIntent(Push.open(this, ""))
                .setContentTitle("길동무 패밀리")
                .setContentText(watched ? "가족이 지금 내 위치를 보고 있어요" : "가족에게 내 위치를 알려주는 중이에요")
                .setOngoing(true)
                .build();
    }

    /** 보는 중인지가 바뀌었으면 알림 글을 바꾼다. */
    private void syncNote() {
        boolean w = Core.engine.watched();
        if (w == lastWatched) return;
        lastWatched = w;
        try {
            getSystemService(NotificationManager.class).notify(11, note(w));
        } catch (Throwable e) {
            // 알림 글을 못 바꿔도 위치 공유는 계속된다
        }
    }

    private void begin() {
        if (cb != null) return;
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            tellStop(this);
            stopSelf();
            return;
        }
        ht = new HandlerThread("kids-loc");
        ht.start();
        h = new android.os.Handler(ht.getLooper());
        client = LocationServices.getFusedLocationProviderClient(this);
        cb = new LocationCallback() {
            @Override
            public void onLocationResult(LocationResult r) {
                Location l = r.getLastLocation();
                if (l == null) return;
                syncNote();
                try {                                                      // 배터리는 읽기만 하고 판단은 서버가 한다(s392)
                    Intent bi = registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                    if (bi != null) {
                        int lv = bi.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1), sc = bi.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, 100), st = bi.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
                        if (lv >= 0 && sc > 0) Core.engine.setBattery(lv * 100 / sc, st == android.os.BatteryManager.BATTERY_STATUS_CHARGING || st == android.os.BatteryManager.BATTERY_STATUS_FULL);
                    }
                } catch (Throwable ignored) {
                    // 배터리를 못 읽어도 위치는 보낸다
                }
                long now = System.currentTimeMillis(), el = android.os.SystemClock.elapsedRealtimeNanos(), off = now - el / 1000000L;
                if (clockOff != 0L && Math.abs(off - clockOff) > 5000L) Core.engine.trackShift(off - clockOff);      // s589: 폰 시계가 바뀌었다 — 들고 있는 길의 시각도 같이 옮긴다
                clockOff = off;
                for (Location q : r.getLocations())                        // s587: 모아서 받은 점을 모두 길에 넣는다(시각은 폰 시계 기준으로 맞춘다)
                    Core.engine.trackFix(q.getLatitude(), q.getLongitude(), q.hasAccuracy() ? q.getAccuracy() : 999f, now - Math.max(0L, (el - q.getElapsedRealtimeNanos()) / 1000000L));
                Core.engine.lastFix(l.getLatitude(), l.getLongitude(), l.getAccuracy(), now);
                Net.postLoc(l.getLatitude(), l.getLongitude(), l.getAccuracy(), l.getTime());
                if (Core.engine.locIntervalMs() != curIv || Core.engine.locBatchMs() != curBt) request();      // 움직임 · 보는 중이 바뀌면 주기를 새로 건다
            }
        };
        request();
    }

    /** 엔진이 정한 주기로 위치 요청을 (다시) 건다. */
    private void request() {
        if (client == null || cb == null || ht == null) return;
        long iv = Core.engine.locIntervalMs(), bt = Core.engine.locBatchMs();
        curIv = iv;
        curBt = bt;
        LocationRequest req = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, iv)
                .setMinUpdateIntervalMillis(iv / 2L)
                .setMaxUpdateDelayMillis(bt)
                .build();
        try {
            client.removeLocationUpdates(cb);
            client.requestLocationUpdates(req, cb, ht.getLooper());
        } catch (SecurityException e) {
            tellStop(this);
            stopSelf();
            return;
        }
        if (Core.engine.isMoving()) {                                      // 위치가 안 잡히는 곳(지하 등)에서 촘촘한 주기에 머물지 않게 1분 뒤 다시 본다
            h.removeCallbacks(recheck);
            h.postDelayed(recheck, 60000L);
        } else {
            armWalk();
        }
    }

    private final Runnable recheck = new Runnable() {
        @Override
        public void run() {
            if (cb == null) return;
            if (Core.engine.locIntervalMs() != curIv || Core.engine.locBatchMs() != curBt) request();
            else if (Core.engine.isMoving()) h.postDelayed(this, 60000L);
        }
    };

    /** 가만히 있는 동안 '걷기 시작' 센서를 걸어 둔다 — 5분 주기를 기다리지 않고 출발하자마자 길을 남긴다. 센서가 없는 폰은 예전처럼 다음 위치에서 알아챈다. */
    private void armWalk() {
        try {
            if (sm == null) sm = getSystemService(android.hardware.SensorManager.class);
            android.hardware.Sensor s = sm == null ? null : sm.getDefaultSensor(android.hardware.Sensor.TYPE_SIGNIFICANT_MOTION);
            if (s == null) return;
            if (walk == null) walk = new android.hardware.TriggerEventListener() {
                @Override
                public void onTrigger(android.hardware.TriggerEvent e) {
                    android.os.Handler k = h;
                    if (k != null) k.post(new Runnable() {
                        @Override
                        public void run() {
                            if (cb == null) return;
                            Core.engine.moveKick();
                            request();
                        }
                    });
                }
            };
            sm.requestTriggerSensor(walk, s);
        } catch (Throwable t) {
            // 센서를 못 걸어도 위치 공유는 계속된다
        }
    }

    static final String STOP_TAG = "locstop";

    /** 켜져 있어야 할 위치 공유가 멈췄다 — 조용히 꺼지지 않고 폰 주인에게 알린다(누르면 앱이 열리며 다시 켜진다). */
    static void tellStop(android.content.Context c) {
        try {
            if (Core.engine != null && Core.engine.locOn() && !Push.fg) Push.show(c, "길동무 패밀리", "위치 공유가 멈췄어요. 눌러서 다시 켜 주세요", STOP_TAG);
        } catch (Throwable t) {
            // 알림을 못 띄워도 그대로
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (client != null && cb != null) client.removeLocationUpdates(cb);
        } catch (Throwable t) {
            // 이미 끝남
        }
        cb = null;
        try {
            if (sm != null && walk != null) sm.cancelTriggerSensor(walk, sm.getDefaultSensor(android.hardware.Sensor.TYPE_SIGNIFICANT_MOTION));
        } catch (Throwable t) {
            // 이미 풀림
        }
        if (h != null) h.removeCallbacksAndMessages(null);
        if (ht != null) ht.quitSafely();
        super.onDestroy();
    }
}
