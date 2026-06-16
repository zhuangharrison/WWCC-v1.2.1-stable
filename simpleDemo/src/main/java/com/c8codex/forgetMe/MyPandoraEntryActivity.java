package com.c8codex.forgetMe;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;

import androidx.core.content.ContextCompat;

import com.c8codex.forgetMe.audio.AudioPackManager;

import org.json.JSONObject;

import io.dcloud.PandoraEntryActivity;

public class MyPandoraEntryActivity extends PandoraEntryActivity {

    private static final String TAG = "WWCCLocalAudio";
    private static final int AUDIO_PERMISSION_REQUEST_CODE = 1201;

    private boolean audioPermissionRequestInFlight = false;
    private boolean audioPermissionDeniedThisProcess = false;
    private AudioPackManager audioPackManager;

    @Override
    public void onCreate(Bundle bundle) {
        DCloudResourceGuard.ensureFresh(this);
        audioPackManager = new AudioPackManager(this);
        super.onCreate(bundle);
        applyTouchFeedbackSuppression("onCreate");
    }

    @Override
    public void onResume() {
        super.onResume();
        final View decorView = getWindow() == null ? null : getWindow().getDecorView();
        if (decorView != null) {
            decorView.post(() -> applyTouchFeedbackSuppression("onResume"));
            return;
        }
        applyTouchFeedbackSuppression("onResume");
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyTouchFeedbackSuppression("onWindowFocusChanged");
        }
    }

    public synchronized String getAudioPackStatus() {
        return getAudioPackManager().getStatusJson();
    }

    public synchronized String extractAudioEntryByUrl(String audioUrl) {
        return getAudioPackManager().extractAudioEntryByUrl(audioUrl);
    }

    public synchronized String clearAudioPackCache(long maxBytes) {
        return getAudioPackManager().clearAudioPackCache(maxBytes);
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

    private AudioPackManager getAudioPackManager() {
        if (audioPackManager == null) {
            audioPackManager = new AudioPackManager(this);
        }
        return audioPackManager;
    }

    private void applyTouchFeedbackSuppression(String source) {
        try {
            final View decorView = getWindow() == null ? null : getWindow().getDecorView();
            final View targetView = decorView != null ? decorView : findViewById(android.R.id.content);
            if (targetView == null) {
                Log.w(TAG, "touch.feedback_skip source=" + source + " reason=no_decor_view");
                return;
            }
            final int updatedCount = disableTouchFeedbackRecursively(targetView);
            Log.i(
                    TAG,
                    "touch.feedback_suppressed source=" + source
                            + " root=" + (decorView != null ? "decor" : "content")
                            + " updatedCount=" + updatedCount
            );
        } catch (Throwable throwable) {
            Log.w(
                    TAG,
                    "touch.feedback_suppression_failed source=" + source
                            + " error=" + escapeJson(throwable.getMessage())
            );
        }
    }

    private int disableTouchFeedbackRecursively(View view) {
        if (view == null) {
            return 0;
        }
        view.setSoundEffectsEnabled(false);
        view.setHapticFeedbackEnabled(false);
        int updatedCount = 1;
        if (view instanceof ViewGroup) {
            final ViewGroup group = (ViewGroup) view;
            for (int index = 0; index < group.getChildCount(); index++) {
                updatedCount += disableTouchFeedbackRecursively(group.getChildAt(index));
            }
        }
        return updatedCount;
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
