package com.c8codex.forgetMe;

import android.Manifest;

//import com.hjq.permissions.OnPermissionCallback;
//import com.hjq.permissions.XXPermissions;

import java.util.List;

import io.dcloud.application.DCloudApplication;

public class MyApplication extends DCloudApplication {


    String[] permissions = new String[]{
            Manifest.permission.BLUETOOTH,
            Manifest.permission.BLUETOOTH_ADMIN,
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.READ_EXTERNAL_STORAGE,
            Manifest.permission.WRITE_EXTERNAL_STORAGE
            // 添加更多的权限
    };

    @Override
    public void onCreate() {
        super.onCreate();
      //  Toaster.init(this, new WhiteToastStyle());

    }

}
