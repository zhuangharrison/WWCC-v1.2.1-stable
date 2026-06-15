package com.c8codex.forgetMe;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;

import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import io.dcloud.PandoraEntryActivity;

public class MyPandoraEntryActivity extends PandoraEntryActivity {

    private static final String TAG = "WWCCLocalAudio";
    private static final int AUDIO_PERMISSION_REQUEST_CODE = 1201;

    private boolean audioPermissionRequestInFlight = false;
    private boolean audioPermissionDeniedThisProcess = false;

    @Override
    public void onCreate(Bundle bundle) {
        DCloudResourceGuard.ensureFresh(this);
        super.onCreate(bundle);
    }

    public synchronized String requestAudioReadPermissionIfNeeded() {
        if (hasAudioReadPermission()) {
            return buildAudioPermissionStateJson(false, "");
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return buildAudioPermissionStateJson(false, "");
        }
        if (audioPermissionRequestInFlight || audioPermissionDeniedThisProcess) {
            return buildAudioPermissionStateJson(false, "");
        }

        final String permission = getAudioReadPermission();
        audioPermissionRequestInFlight = true;
        Log.i(TAG, "audio.permission_request permission=" + permission);
        runOnUiThread(() -> {
            try {
                requestPermissions(
                        new String[]{permission},
                        AUDIO_PERMISSION_REQUEST_CODE
                );
            } catch (Throwable throwable) {
                synchronized (MyPandoraEntryActivity.this) {
                    audioPermissionRequestInFlight = false;
                }
                Log.w(
                        TAG,
                        "audio.permission_request_failed permission=" + permission
                                + " error=" + throwable.getMessage()
                );
            }
        });
        return buildAudioPermissionStateJson(true, "");
    }

    public synchronized String peekAudioReadPermissionState() {
        return buildAudioPermissionStateJson(false, "");
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            String[] permissions,
            int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != AUDIO_PERMISSION_REQUEST_CODE) {
            return;
        }

        final boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        final String permission = permissions.length > 0
                ? permissions[0]
                : getAudioReadPermission();
        synchronized (this) {
            audioPermissionRequestInFlight = false;
            audioPermissionDeniedThisProcess = !granted;
        }

        if (granted) {
            Log.i(TAG, "audio.permission_granted permission=" + permission);
        } else {
            Log.w(TAG, "audio.permission_denied permission=" + permission);
        }
    }

    private boolean hasAudioReadPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return true;
        }
        return ContextCompat.checkSelfPermission(
                this,
                getAudioReadPermission()
        ) == PackageManager.PERMISSION_GRANTED;
    }

    private String getAudioReadPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? Manifest.permission.READ_MEDIA_AUDIO
                : Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private synchronized String buildAudioPermissionStateJson(
            boolean requestTriggered,
            String error
    ) {
        try {
            final boolean granted = hasAudioReadPermission();
            if (granted) {
                audioPermissionRequestInFlight = false;
            }
            final JSONObject payload = new JSONObject();
            payload.put("sdkInt", Build.VERSION.SDK_INT);
            payload.put("permission", getAudioReadPermission());
            payload.put("granted", granted);
            payload.put("requesting", audioPermissionRequestInFlight);
            payload.put("deniedOnce", audioPermissionDeniedThisProcess);
            payload.put(
                    "canRequest",
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                            && !granted
                            && !audioPermissionRequestInFlight
                            && !audioPermissionDeniedThisProcess
            );
            payload.put("requestTriggered", requestTriggered);
            payload.put("error", error == null ? "" : error);
            payload.put("status", getPermissionStatus(granted));
            return payload.toString();
        } catch (Throwable throwable) {
            return "{\"sdkInt\":" + Build.VERSION.SDK_INT
                    + ",\"permission\":\"" + getAudioReadPermission() + "\""
                    + ",\"granted\":false"
                    + ",\"requesting\":false"
                    + ",\"deniedOnce\":" + audioPermissionDeniedThisProcess
                    + ",\"canRequest\":false"
                    + ",\"requestTriggered\":" + requestTriggered
                    + ",\"status\":\"unavailable\""
                    + ",\"error\":\"" + escapeJson(throwable.getMessage()) + "\"}";
        }
    }

    private String getPermissionStatus(boolean granted) {
        if (granted) {
            return "granted";
        }
        if (audioPermissionRequestInFlight) {
            return "requesting";
        }
        if (audioPermissionDeniedThisProcess) {
            return "denied_once";
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return "granted";
        }
        return "idle";
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
