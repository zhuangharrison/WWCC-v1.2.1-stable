package com.c8codex.forgetMe;

import android.content.Intent;
import android.os.Bundle;

import io.dcloud.PandoraEntry;

public class PandoraMyEntry extends PandoraEntry {

    @Override
    protected void onCreate(Bundle bundle) {
        DCloudResourceGuard.ensureFresh(this);
        super.onCreate(bundle);
    }

    @Override
    public void startActivity(Intent intent) {
        intent.removeExtra("__start_from_to_class__");
        intent.setClass(this, MyPandoraEntryActivity.class);
        super.startActivity(intent);
    }
}
