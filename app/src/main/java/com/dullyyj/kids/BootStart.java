package com.dullyyj.kids;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

/** s587: 폰을 껐다 켰거나 앱이 업데이트됐다 — 켜 둔 위치 공유를 이어서 켠다. 못 켜는 상태면 조용히 있지 않고 알린다. */
public class BootStart extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        try {
            Core.init(c.getApplicationContext());
            if (!Core.engine.locOn()) return;
            LocPerm.tell(c);
            boolean ok = c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    && (Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED);      // 앱이 뒤에 있을 때는 '항상 허용' 이어야 켤 수 있다
            if (ok) c.startForegroundService(new Intent(c, LocationService.class));
            else LocationService.tellStop(c);
        } catch (Throwable t) {
            LocationService.tellStop(c);
        }
    }
}
