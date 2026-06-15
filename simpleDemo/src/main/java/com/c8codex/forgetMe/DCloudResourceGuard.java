package com.c8codex.forgetMe;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

final class DCloudResourceGuard {

    private static final String TAG = "WWCCDCloudGuard";
    private static final String APP_ID = "__UNI__AE20757";
    private static final String RESOURCE_VERSION = "1.2.5-20260615-cachefix2";
    private static final String PREFS_NAME = "wwcc_dcloud_resource_guard";
    private static final String KEY_RESOURCE_VERSION = "resource_version";

    private DCloudResourceGuard() {
    }

    static synchronized void ensureFresh(Context context) {
        if (context == null) {
            return;
        }

        Context appContext = context.getApplicationContext() == null
                ? context
                : context.getApplicationContext();
        clearWeexRuntimeCache(appContext);
        SharedPreferences prefs = appContext.getSharedPreferences(
                PREFS_NAME,
                Context.MODE_PRIVATE
        );
        String previousVersion = prefs.getString(KEY_RESOURCE_VERSION, "");
        if (RESOURCE_VERSION.equals(previousVersion)) {
            Log.i(TAG, "dcloud.cache_guard_skip version=" + RESOURCE_VERSION);
            return;
        }

        boolean failed = false;
        int found = 0;
        int deleted = 0;
        for (File appCacheDir : candidateAppCacheDirs(appContext)) {
            if (appCacheDir == null || !appCacheDir.exists()) {
                continue;
            }
            found++;
            if (deleteRecursively(appCacheDir)) {
                deleted++;
                Log.i(TAG, "dcloud.cache_deleted path=" + appCacheDir.getAbsolutePath());
            } else {
                failed = true;
                Log.w(TAG, "dcloud.cache_delete_failed path=" + appCacheDir.getAbsolutePath());
            }
        }

        if (!failed) {
            prefs.edit().putString(KEY_RESOURCE_VERSION, RESOURCE_VERSION).apply();
        }
        Log.i(
                TAG,
                "dcloud.cache_guard_done version=" + RESOURCE_VERSION
                        + " previous=" + previousVersion
                        + " found=" + found
                        + " deleted=" + deleted
                        + " failed=" + failed
        );
    }

    private static List<File> candidateAppCacheDirs(Context context) {
        List<File> dirs = new ArrayList<>();
        addCandidateFromOwnedDir(dirs, context.getExternalFilesDir(null));
        addCandidateFromOwnedDir(dirs, context.getExternalCacheDir());
        return dirs;
    }

    private static void clearWeexRuntimeCache(Context context) {
        for (File cacheDir : candidateWeexCacheDirs(context)) {
            if (cacheDir == null || !cacheDir.exists()) {
                continue;
            }
            if (deleteRecursively(cacheDir)) {
                Log.i(TAG, "dcloud.weex_cache_deleted path=" + cacheDir.getAbsolutePath());
            } else {
                Log.w(TAG, "dcloud.weex_cache_delete_failed path=" + cacheDir.getAbsolutePath());
            }
        }
    }

    private static List<File> candidateWeexCacheDirs(Context context) {
        List<File> dirs = new ArrayList<>();
        File cacheDir = context.getCacheDir();
        addUniqueCandidate(dirs, new File(new File(cacheDir, "cache"), "weex"));
        addUniqueCandidate(dirs, new File(cacheDir, "weex"));
        addUniqueCandidate(dirs, new File(context.getCodeCacheDir(), "weex"));
        return dirs;
    }

    private static void addCandidateFromOwnedDir(List<File> dirs, File ownedDir) {
        if (ownedDir == null || ownedDir.getParentFile() == null) {
            return;
        }
        File candidate = new File(new File(ownedDir.getParentFile(), "apps"), APP_ID);
        addUniqueCandidate(dirs, candidate);
    }

    private static void addUniqueCandidate(List<File> dirs, File candidate) {
        if (candidate == null) {
            return;
        }
        String candidatePath = candidate.getAbsolutePath();
        for (File existing : dirs) {
            if (candidatePath.equals(existing.getAbsolutePath())) {
                return;
            }
        }
        dirs.add(candidate);
    }

    private static boolean deleteRecursively(File target) {
        if (target == null || !target.exists()) {
            return true;
        }
        File[] children = target.listFiles();
        if (children != null) {
            for (File child : children) {
                if (!deleteRecursively(child)) {
                    return false;
                }
            }
        }
        return target.delete();
    }
}
