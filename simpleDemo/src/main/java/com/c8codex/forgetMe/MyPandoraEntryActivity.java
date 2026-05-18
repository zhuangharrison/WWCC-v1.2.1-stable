package com.c8codex.forgetMe;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

//import com.hjq.permissions.OnPermissionCallback;
//import com.hjq.permissions.XXPermissions;

import java.util.List;

import io.dcloud.PandoraEntryActivity;

public class MyPandoraEntryActivity extends PandoraEntryActivity {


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
    public void onCreate(Bundle bundle) {
        super.onCreate(bundle);
//        XXPermissions.with(MyPandoraEntryActivity.this).permission(permissions).unchecked()
//                .request(new OnPermissionCallback() {
//                    @Override
//                    public void onGranted(List<String> permissions, boolean all) {
//
//                        Toast.makeText(MyPandoraEntryActivity.this, "获取权限成功", Toast.LENGTH_LONG);
//                        if (!all) {
//                            System.exit(0);
//                            return;
//                        }
//                        Toast.makeText(MyPandoraEntryActivity.this, "获取权限成功", Toast.LENGTH_LONG);
//                    }
//
//                    @Override
//                    public void onDenied(List<String> permissions, boolean never) {
//                        if (never) {
//                            //toast("被永久拒绝授权，请手动授予录音和日历权限");
//                            // 如果是被永久拒绝就跳转到应用权限系统设置页面
//                            XXPermissions.startPermissionActivity(MyPandoraEntryActivity.this, permissions);
//                        } else {
//                          //  toast("获取录音和日历权限失败");
//                        }
//                    }
//
//
//                });

    }


}
