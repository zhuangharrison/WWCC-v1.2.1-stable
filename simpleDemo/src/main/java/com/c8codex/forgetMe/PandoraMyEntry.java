package com.c8codex.forgetMe;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;
//
//import com.hjq.permissions.OnPermissionCallback;
//import com.hjq.permissions.XXPermissions;

import java.util.List;

import io.dcloud.PandoraEntry;
import io.dcloud.PandoraEntryActivity;

public class PandoraMyEntry extends PandoraEntry {




    @Override
    protected void onCreate(Bundle bundle) {

        super.onCreate(bundle);


    }


    @Override
    public void startActivity(Intent intent) {

        intent.removeExtra("__start_from_to_class__");

        // intent.removeExtra("__start_from_to_class__");
        intent.setClass(this, MyPandoraEntryActivity.class);
        super.startActivity(intent);
    }
}
