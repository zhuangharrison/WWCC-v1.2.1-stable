package com.c8codex.forgetMe.audio;

import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.content.Context;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.RandomAccessFile;
import java.net.URLDecoder;
import java.nio.channels.FileChannel;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class AudioPackManager {
    private static final String TAG = "WWCCAudioPack";
    private static final String ASSET_PACK_DIR = "wwcc-audio";
    private static final String PACK_DIR_NAME = "wwcc-audio";
    private static final String CACHE_DIR_NAME = "wwcc-audio-pack";
    private static final String PACK_FILE_NAME = "word-audio-v1.pack";
    private static final String INDEX_FILE_NAME = "audio-index-v1.tsv";
    private static final String READY_FILE_NAME = "audio-ready-v1.json";
    private static final String VERSION = "audio-pack-v1";
    private static final String OSS_HOST = "https://mrzai.oss-cn-shenzhen.aliyuncs.com";
    private static final long DEFAULT_CACHE_MAX_BYTES = 128L * 1024L * 1024L;
    private static final long LOW_STORAGE_RESERVE_BYTES = 8L * 1024L * 1024L;
    private static final long UNREADY_RELOAD_RETRY_MS = 5000L;

    private final Context context;
    private final Map<String, Object> entryLocks = new HashMap<>();

    private boolean loaded = false;
    private String status = "missing";
    private String error = "";
    private int entryCount = 0;
    private long lastLoadAttemptAt = 0L;
    private PackSource activeSource;
    private String activeSourceName = "";
    private String activeSourcePath = "";
    private long activePackBytes = -1L;
    private File cacheDir;
    private Map<String, AudioPackEntry> entries = Collections.emptyMap();

    public AudioPackManager(Context context) {
        this.context = context.getApplicationContext();
    }

    public synchronized String getStatusJson() {
        ensureLoaded();
        return statusJson();
    }

    public String extractAudioEntryByUrl(String audioUrl) {
        ensureLoaded();
        if (!"ready".equals(status)) {
            return resultJson("not_ready", "", "", "", 0L, error);
        }

        final String normalizedUrl;
        final String contentId;
        try {
            normalizedUrl = normalizeAudioUrl(audioUrl);
            if (normalizedUrl.length() == 0) {
                return resultJson("invalid_url", "", "", "", 0L, "unsupported_url");
            }
            contentId = sha1(normalizedUrl);
        } catch (Throwable throwable) {
            return resultJson("invalid_url", "", "", "", 0L, safeMessage(throwable));
        }

        final AudioPackEntry entry = entries.get(contentId);
        if (entry == null) {
            return resultJson("missing", "", contentId, "", 0L, "entry_not_found");
        }
        Log.i(TAG, "pack.lookup source=" + activeSourceName + " contentId=" + contentId);

        final Object lock = getEntryLock(contentId);
        synchronized (lock) {
            try {
                ensureCacheDir();
                final File cacheFile = new File(cacheDir, contentId + ".mp3");
                if (isValidCache(cacheFile, entry)) {
                    cacheFile.setLastModified(System.currentTimeMillis());
                    Log.i(TAG, "pack.cache_hit source=" + activeSourceName + " contentId=" + contentId);
                    return resultJson(
                            "ok",
                            "pack_cache",
                            contentId,
                            cacheFile.getAbsolutePath(),
                            cacheFile.length(),
                            ""
                    );
                }
                if (cacheFile.exists() && !cacheFile.delete()) {
                    Log.w(TAG, "pack.cache_delete_failed path=" + cacheFile.getAbsolutePath());
                }

                if (!hasUsableSpace(entry.length)) {
                    clearAudioPackCacheInternal(DEFAULT_CACHE_MAX_BYTES - entry.length);
                }
                if (!hasUsableSpace(entry.length)) {
                    return resultJson("low_storage", "", contentId, "", 0L, "cache_low_storage");
                }

                final File tempFile = new File(cacheDir, contentId + ".tmp");
                if (tempFile.exists() && !tempFile.delete()) {
                    Log.w(TAG, "pack.tmp_delete_failed path=" + tempFile.getAbsolutePath());
                }
                extractToTemp(entry, tempFile);
                if (!isValidCache(tempFile, entry)) {
                    if (tempFile.exists() && !tempFile.delete()) {
                        Log.w(TAG, "pack.invalid_tmp_delete_failed path=" + tempFile.getAbsolutePath());
                    }
                    return resultJson("corrupt", "", contentId, "", 0L, "extracted_sha1_mismatch");
                }
                if (cacheFile.exists() && !cacheFile.delete()) {
                    Log.w(TAG, "pack.cache_replace_delete_failed path=" + cacheFile.getAbsolutePath());
                }
                if (!tempFile.renameTo(cacheFile)) {
                    return resultJson("io_error", "", contentId, "", 0L, "rename_failed");
                }
                cacheFile.setLastModified(System.currentTimeMillis());
                clearAudioPackCacheInternal(DEFAULT_CACHE_MAX_BYTES);
                Log.i(TAG, "pack.extract_hit source=" + activeSourceName
                        + " contentId=" + contentId
                        + " bytes=" + cacheFile.length());
                return resultJson(
                        "ok",
                        "pack_extract",
                        contentId,
                        cacheFile.getAbsolutePath(),
                        cacheFile.length(),
                        ""
                );
            } catch (Throwable throwable) {
                Log.w(TAG, "pack.extract_error source=" + activeSourceName
                        + " contentId=" + contentId
                        + " error=" + safeMessage(throwable));
                return resultJson("io_error", "", contentId, "", 0L, safeMessage(throwable));
            }
        }
    }

    public synchronized String clearAudioPackCache(long maxBytes) {
        try {
            ensureCacheDir();
            final long remaining = clearAudioPackCacheInternal(maxBytes);
            final JSONObject payload = new JSONObject();
            payload.put("status", "ok");
            payload.put("remainingBytes", remaining);
            payload.put("maxBytes", maxBytes);
            payload.put("error", "");
            return payload.toString();
        } catch (Throwable throwable) {
            return simpleJson("io_error", safeMessage(throwable));
        }
    }

    private synchronized void ensureLoaded() {
        if (loaded) {
            if ("ready".equals(status)
                    || System.currentTimeMillis() - lastLoadAttemptAt < UNREADY_RELOAD_RETRY_MS) {
                return;
            }
        }
        loaded = true;
        lastLoadAttemptAt = System.currentTimeMillis();
        status = "missing";
        error = "";
        entryCount = 0;
        activeSource = null;
        activeSourceName = "";
        activeSourcePath = "";
        activePackBytes = -1L;
        entries = Collections.emptyMap();

        final ArrayList<PackSource> sources = buildPackSources();
        final StringBuilder errors = new StringBuilder();
        String finalStatus = "missing";
        for (PackSource source : sources) {
            final LoadResult result = tryLoadSource(source);
            if ("ready".equals(result.status)) {
                activeSource = source;
                activeSourceName = source.name();
                activeSourcePath = source.displayPath();
                activePackBytes = result.packBytes;
                entries = result.entries;
                entryCount = entries.size();
                setStatus("ready", "");
                ensureCacheDir();
                source.writeNoMedia();
                writeNoMedia(new File(cacheDir, ".nomedia"));
                return;
            }
            if (!"missing".equals(result.status) && "missing".equals(finalStatus)) {
                finalStatus = result.status;
            }
            appendLoadError(errors, source.name(), result.error);
        }
        setStatus(finalStatus, errors.toString());
    }

    private void setStatus(String status, String error) {
        this.status = status;
        this.error = error == null ? "" : error;
        Log.i(TAG, "pack.status status=" + this.status
                + " source=" + activeSourceName
                + " path=" + activeSourcePath
                + " error=" + this.error);
    }

    private ArrayList<PackSource> buildPackSources() {
        final ArrayList<PackSource> sources = new ArrayList<>();
        sources.add(new AssetPackSource(context.getAssets()));

        File filesRoot = context.getExternalFilesDir(null);
        if (filesRoot == null) {
            filesRoot = context.getFilesDir();
        }
        sources.add(new FilePackSource(new File(filesRoot, PACK_DIR_NAME)));
        return sources;
    }

    private LoadResult tryLoadSource(PackSource source) {
        try {
            if (!source.hasReady()) {
                return LoadResult.failed("missing", "ready_marker_missing");
            }
            if (!source.hasPack()) {
                return LoadResult.failed("missing", "pack_missing");
            }
            if (!source.hasIndex()) {
                return LoadResult.failed("missing", "index_missing");
            }

            final JSONObject ready = new JSONObject(readStreamText(source.openReady()));
            if (!VERSION.equals(ready.optString("version", ""))) {
                return LoadResult.failed("version_mismatch", "ready_version_mismatch");
            }

            final long packBytes = source.packLength();
            final long expectedPackBytes = ready.optLong("packBytes", -1L);
            if (expectedPackBytes >= 0L && packBytes != expectedPackBytes) {
                return LoadResult.failed("corrupt", "pack_size_mismatch");
            }

            final String expectedIndexSha256 = ready.optString("indexSha256", "");
            if (expectedIndexSha256.length() > 0
                    && !expectedIndexSha256.equalsIgnoreCase(sha256Stream(source.openIndex()))) {
                return LoadResult.failed("corrupt", "index_sha256_mismatch");
            }

            final Map<String, AudioPackEntry> loadedEntries = readIndex(source.openIndex());
            final int expectedEntries = ready.optInt("entryCount", loadedEntries.size());
            if (expectedEntries != loadedEntries.size()) {
                return LoadResult.failed("version_mismatch", "entry_count_mismatch");
            }
            return LoadResult.ready(packBytes, loadedEntries);
        } catch (Throwable throwable) {
            return LoadResult.failed("corrupt", safeMessage(throwable));
        }
    }

    private void appendLoadError(StringBuilder builder, String source, String error) {
        if (builder.length() > 0) {
            builder.append("; ");
        }
        builder.append(source).append(":");
        builder.append(error == null || error.length() == 0 ? "unknown" : error);
    }

    private Map<String, AudioPackEntry> readIndex(InputStream input) throws Exception {
        final Map<String, AudioPackEntry> map = new HashMap<>();
        final BufferedReader reader = new BufferedReader(
                new InputStreamReader(input, "UTF-8")
        );
        try {
            String line = reader.readLine();
            if (line == null || !line.startsWith("contentId\t")) {
                throw new IllegalStateException("invalid_index_header");
            }
            while ((line = reader.readLine()) != null) {
                if (line.trim().length() == 0) {
                    continue;
                }
                final String[] parts = line.split("\t", -1);
                if (parts.length < 7) {
                    throw new IllegalStateException("invalid_index_row");
                }
                final AudioPackEntry entry = new AudioPackEntry(
                        parts[0],
                        Long.parseLong(parts[1]),
                        Long.parseLong(parts[2]),
                        parts[3],
                        parts[4],
                        parts[5],
                        parts[6]
                );
                map.put(entry.contentId, entry);
            }
        } finally {
            reader.close();
        }
        return map;
    }

    private void extractToTemp(AudioPackEntry entry, File tempFile) throws Exception {
        if (activeSource == null) {
            throw new IllegalStateException("pack_source_missing");
        }
        if (entry.offset < 0L
                || entry.length <= 0L
                || activePackBytes < 0L
                || entry.offset > activePackBytes - entry.length) {
            throw new IllegalStateException("entry_out_of_bounds");
        }
        activeSource.extractTo(entry, tempFile);
    }

    private boolean isValidCache(File file, AudioPackEntry entry) {
        try {
            return file.isFile()
                    && file.length() == entry.length
                    && entry.sha1.equalsIgnoreCase(sha1File(file));
        } catch (Throwable throwable) {
            return false;
        }
    }

    private boolean hasUsableSpace(long bytesNeeded) {
        ensureCacheDir();
        return cacheDir.getUsableSpace() > bytesNeeded + LOW_STORAGE_RESERVE_BYTES;
    }

    private long clearAudioPackCacheInternal(long maxBytes) {
        ensureCacheDir();
        final File[] files = cacheDir.listFiles();
        if (files == null) {
            return 0L;
        }
        final ArrayList<File> candidates = new ArrayList<>();
        long total = 0L;
        for (File file : files) {
            if (file.isFile() && file.getName().endsWith(".mp3")) {
                total += file.length();
                candidates.add(file);
            }
        }
        if (total <= maxBytes) {
            return total;
        }
        sortFilesByLastModified(candidates);
        for (File file : candidates) {
            if (total <= maxBytes) {
                break;
            }
            final long length = file.length();
            if (file.delete()) {
                total -= length;
            }
        }
        return total;
    }

    private void ensureCacheDir() {
        if (cacheDir != null) {
            return;
        }
        File root = context.getExternalCacheDir();
        if (root == null) {
            root = context.getCacheDir();
        }
        cacheDir = new File(new File(root, CACHE_DIR_NAME), "v1");
        if (!cacheDir.exists() && !cacheDir.mkdirs()) {
            throw new IllegalStateException("cache_dir_create_failed");
        }
    }

    private synchronized Object getEntryLock(String contentId) {
        Object lock = entryLocks.get(contentId);
        if (lock == null) {
            lock = new Object();
            entryLocks.put(contentId, lock);
        }
        return lock;
    }

    private interface PackSource {
        String name();

        String displayPath();

        boolean hasReady();

        boolean hasPack();

        boolean hasIndex();

        InputStream openReady() throws Exception;

        InputStream openIndex() throws Exception;

        long packLength() throws Exception;

        void extractTo(AudioPackEntry entry, File tempFile) throws Exception;

        void writeNoMedia();
    }

    private static final class AssetPackSource implements PackSource {
        private final AssetManager assetManager;

        AssetPackSource(AssetManager assetManager) {
            this.assetManager = assetManager;
        }

        @Override
        public String name() {
            return "apk_assets";
        }

        @Override
        public String displayPath() {
            return "assets/" + ASSET_PACK_DIR;
        }

        @Override
        public boolean hasReady() {
            return assetExists(READY_FILE_NAME);
        }

        @Override
        public boolean hasPack() {
            return assetExists(PACK_FILE_NAME);
        }

        @Override
        public boolean hasIndex() {
            return assetExists(INDEX_FILE_NAME);
        }

        @Override
        public InputStream openReady() throws Exception {
            return assetManager.open(assetPath(READY_FILE_NAME));
        }

        @Override
        public InputStream openIndex() throws Exception {
            return assetManager.open(assetPath(INDEX_FILE_NAME));
        }

        @Override
        public long packLength() throws Exception {
            final AssetFileDescriptor descriptor = assetManager.openFd(assetPath(PACK_FILE_NAME));
            try {
                return descriptor.getLength();
            } finally {
                descriptor.close();
            }
        }

        @Override
        public void extractTo(AudioPackEntry entry, File tempFile) throws Exception {
            final AssetFileDescriptor descriptor = assetManager.openFd(assetPath(PACK_FILE_NAME));
            FileInputStream input = null;
            final FileOutputStream output = new FileOutputStream(tempFile);
            try {
                input = new FileInputStream(descriptor.getFileDescriptor());
                final FileChannel channel = input.getChannel();
                channel.position(descriptor.getStartOffset() + entry.offset);
                copyExact(input, output, entry.length);
            } finally {
                try {
                    output.close();
                } finally {
                    if (input != null) {
                        try {
                            input.close();
                        } finally {
                            descriptor.close();
                        }
                    } else {
                        descriptor.close();
                    }
                }
            }
        }

        @Override
        public void writeNoMedia() {
        }

        private boolean assetExists(String fileName) {
            InputStream input = null;
            try {
                input = assetManager.open(assetPath(fileName));
                return true;
            } catch (Throwable throwable) {
                return false;
            } finally {
                if (input != null) {
                    try {
                        input.close();
                    } catch (Throwable ignored) {
                    }
                }
            }
        }

        private String assetPath(String fileName) {
            return ASSET_PACK_DIR + "/" + fileName;
        }
    }

    private final class FilePackSource implements PackSource {
        private final File baseDir;
        private final File readyFile;
        private final File indexFile;
        private final File packFile;

        FilePackSource(File baseDir) {
            this.baseDir = baseDir;
            this.readyFile = new File(baseDir, READY_FILE_NAME);
            this.indexFile = new File(baseDir, INDEX_FILE_NAME);
            this.packFile = new File(baseDir, PACK_FILE_NAME);
        }

        @Override
        public String name() {
            return "external_private";
        }

        @Override
        public String displayPath() {
            return baseDir.getAbsolutePath();
        }

        @Override
        public boolean hasReady() {
            return readyFile.isFile();
        }

        @Override
        public boolean hasPack() {
            return packFile.isFile();
        }

        @Override
        public boolean hasIndex() {
            return indexFile.isFile();
        }

        @Override
        public InputStream openReady() throws Exception {
            return new FileInputStream(readyFile);
        }

        @Override
        public InputStream openIndex() throws Exception {
            return new FileInputStream(indexFile);
        }

        @Override
        public long packLength() {
            return packFile.length();
        }

        @Override
        public void extractTo(AudioPackEntry entry, File tempFile) throws Exception {
            final RandomAccessFile input = new RandomAccessFile(packFile, "r");
            final FileOutputStream output = new FileOutputStream(tempFile);
            try {
                input.seek(entry.offset);
                copyExact(input, output, entry.length);
            } finally {
                try {
                    output.close();
                } finally {
                    input.close();
                }
            }
        }

        @Override
        public void writeNoMedia() {
            AudioPackManager.this.writeNoMedia(new File(baseDir, ".nomedia"));
        }
    }

    private static final class LoadResult {
        final String status;
        final String error;
        final long packBytes;
        final Map<String, AudioPackEntry> entries;

        private LoadResult(String status, String error, long packBytes, Map<String, AudioPackEntry> entries) {
            this.status = status;
            this.error = error;
            this.packBytes = packBytes;
            this.entries = entries;
        }

        static LoadResult ready(long packBytes, Map<String, AudioPackEntry> entries) {
            return new LoadResult("ready", "", packBytes, entries);
        }

        static LoadResult failed(String status, String error) {
            return new LoadResult(status, error, -1L, Collections.<String, AudioPackEntry>emptyMap());
        }
    }

    private static void copyExact(InputStream input, FileOutputStream output, long byteCount) throws Exception {
        long remaining = byteCount;
        final byte[] buffer = new byte[64 * 1024];
        while (remaining > 0L) {
            final int toRead = (int) Math.min(buffer.length, remaining);
            final int read = input.read(buffer, 0, toRead);
            if (read < 0) {
                throw new IllegalStateException("pack_eof");
            }
            output.write(buffer, 0, read);
            remaining -= read;
        }
    }

    private static void copyExact(RandomAccessFile input, FileOutputStream output, long byteCount) throws Exception {
        long remaining = byteCount;
        final byte[] buffer = new byte[64 * 1024];
        while (remaining > 0L) {
            final int toRead = (int) Math.min(buffer.length, remaining);
            final int read = input.read(buffer, 0, toRead);
            if (read < 0) {
                throw new IllegalStateException("pack_eof");
            }
            output.write(buffer, 0, read);
            remaining -= read;
        }
    }

    private String normalizeAudioUrl(String value) throws Exception {
        if (value == null) {
            return "";
        }
        String input = value.trim();
        if (input.length() == 0) {
            return "";
        }

        int cut = input.length();
        final int query = input.indexOf('?');
        final int hash = input.indexOf('#');
        if (query >= 0) {
            cut = Math.min(cut, query);
        }
        if (hash >= 0) {
            cut = Math.min(cut, hash);
        }
        input = input.substring(0, cut);

        String path = input;
        final String lower = input.toLowerCase(Locale.US);
        if (lower.startsWith("http://") || lower.startsWith("https://")) {
            final int scheme = input.indexOf("://");
            final int hostStart = scheme + 3;
            final int pathStart = input.indexOf('/', hostStart);
            if (pathStart < 0) {
                return "";
            }
            final String host = input.substring(hostStart, pathStart).toLowerCase(Locale.US);
            if (!"mrzai.oss-cn-shenzhen.aliyuncs.com".equals(host)) {
                return "";
            }
            path = input.substring(pathStart + 1);
        }

        path = URLDecoder.decode(path, "UTF-8")
                .replace('\\', '/')
                .replaceAll("^/+", "")
                .toLowerCase(Locale.US);
        if (path.contains("..") || !path.endsWith(".mp3")) {
            return "";
        }
        if (path.startsWith("word-us/")) {
            path = "words-us/" + path.substring("word-us/".length());
        }

        final String[] parts = path.split("/");
        if (parts.length == 3
                && "word".equals(parts[0])
                && ("oss_upload_part1_10000".equals(parts[1])
                || "oss_upload_part2_875".equals(parts[1]))) {
            return OSS_HOST + "/" + path;
        }
        if (parts.length == 4
                && "word".equals(parts[0])
                && "gate_b_missing_audio".equals(parts[1])
                && ("us".equals(parts[2]) || "uk".equals(parts[2]))) {
            return OSS_HOST + "/" + path;
        }
        if (parts.length == 3
                && ("oss_upload_part1_10000".equals(parts[0])
                || "oss_upload_part2_875".equals(parts[0]))) {
            return OSS_HOST + "/word/" + parts[0] + "/" + parts[2];
        }
        if (parts.length == 3
                && "gate_b_missing_audio".equals(parts[0])
                && ("us".equals(parts[1]) || "uk".equals(parts[1]))) {
            return OSS_HOST + "/word/gate_b_missing_audio/" + parts[1] + "/" + parts[2];
        }
        if (parts.length == 3
                && "words-us".equals(parts[0])
                && ("oss_upload_us_part1_10000".equals(parts[1])
                || "oss_upload_us_part2_219".equals(parts[1]))) {
            return OSS_HOST + "/" + path;
        }
        if (parts.length == 4
                && "words-us".equals(parts[0])
                && ("oss_upload_us_part1_10000".equals(parts[1])
                || "oss_upload_us_part2_219".equals(parts[1]))) {
            return OSS_HOST + "/words-us/" + parts[1] + "/" + parts[3];
        }
        if (parts.length == 1 && parts[0].matches("lytc[a-z0-9]+\\.mp3")) {
            return OSS_HOST + "/" + path;
        }
        if (parts.length == 3 && "lytc".equals(parts[0])
                && parts[2].matches("lytc[a-z0-9]+\\.mp3")) {
            return OSS_HOST + "/" + parts[2];
        }
        return "";
    }

    private String statusJson() {
        try {
            final JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("version", VERSION);
            payload.put("entryCount", entryCount);
            payload.put("source", activeSourceName);
            payload.put("sourcePath", activeSourcePath);
            payload.put("error", error);
            return payload.toString();
        } catch (Throwable throwable) {
            return simpleJson("unavailable", safeMessage(throwable));
        }
    }

    private String resultJson(
            String status,
            String source,
            String contentId,
            String cachePath,
            long bytes,
            String error
    ) {
        try {
            final JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("source", source == null ? "" : source);
            payload.put("contentId", contentId == null ? "" : contentId);
            payload.put("cachePath", cachePath == null ? "" : cachePath);
            payload.put("bytes", bytes);
            payload.put("packSource", activeSourceName);
            payload.put("error", error == null ? "" : error);
            return payload.toString();
        } catch (Throwable throwable) {
            return simpleJson("io_error", safeMessage(throwable));
        }
    }

    private String simpleJson(String status, String error) {
        try {
            final JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("error", error == null ? "" : error);
            return payload.toString();
        } catch (Throwable throwable) {
            return "{\"status\":\"unavailable\",\"error\":\"json_failed\"}";
        }
    }

    private String readStreamText(InputStream input) throws Exception {
        final ByteArrayOutputStream output = new ByteArrayOutputStream();
        final byte[] buffer = new byte[16 * 1024];
        try {
            while (true) {
                final int read = input.read(buffer);
                if (read < 0) {
                    break;
                }
                output.write(buffer, 0, read);
            }
            return new String(output.toByteArray(), "UTF-8");
        } finally {
            input.close();
        }
    }

    private String sha1File(File file) throws Exception {
        return digestFile(file, "SHA-1");
    }

    private String sha256Stream(InputStream input) throws Exception {
        return digestStream(input, "SHA-256");
    }

    private String digestFile(File file, String algorithm) throws Exception {
        final MessageDigest digest = MessageDigest.getInstance(algorithm);
        final FileInputStream input = new FileInputStream(file);
        final byte[] buffer = new byte[64 * 1024];
        try {
            while (true) {
                final int read = input.read(buffer);
                if (read < 0) {
                    break;
                }
                digest.update(buffer, 0, read);
            }
        } finally {
            input.close();
        }
        return toHex(digest.digest());
    }

    private String digestStream(InputStream input, String algorithm) throws Exception {
        final MessageDigest digest = MessageDigest.getInstance(algorithm);
        final byte[] buffer = new byte[64 * 1024];
        try {
            while (true) {
                final int read = input.read(buffer);
                if (read < 0) {
                    break;
                }
                digest.update(buffer, 0, read);
            }
        } finally {
            input.close();
        }
        return toHex(digest.digest());
    }

    private String sha1(String value) throws Exception {
        final MessageDigest digest = MessageDigest.getInstance("SHA-1");
        return toHex(digest.digest(value.getBytes("UTF-8")));
    }

    private String toHex(byte[] bytes) {
        final StringBuilder builder = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            final String hex = Integer.toHexString(value & 0xff);
            if (hex.length() == 1) {
                builder.append('0');
            }
            builder.append(hex);
        }
        return builder.toString();
    }

    private void writeNoMedia(File file) {
        try {
            if (!file.exists()) {
                final File parent = file.getParentFile();
                if (parent != null && !parent.exists()) {
                    parent.mkdirs();
                }
                new FileOutputStream(file).close();
            }
        } catch (Throwable throwable) {
            Log.w(TAG, "pack.nomedia_failed path=" + file.getAbsolutePath());
        }
    }

    private void sortFilesByLastModified(ArrayList<File> files) {
        if (files.size() < 2) {
            return;
        }
        quickSortFilesByLastModified(files, 0, files.size() - 1);
    }

    private void quickSortFilesByLastModified(ArrayList<File> files, int left, int right) {
        int start = left;
        int end = right;
        final File pivot = files.get(left + (right - left) / 2);
        while (start <= end) {
            while (compareFilesByLastModified(files.get(start), pivot) < 0) {
                start++;
            }
            while (compareFilesByLastModified(files.get(end), pivot) > 0) {
                end--;
            }
            if (start <= end) {
                final File temp = files.get(start);
                files.set(start, files.get(end));
                files.set(end, temp);
                start++;
                end--;
            }
        }
        if (left < end) {
            quickSortFilesByLastModified(files, left, end);
        }
        if (start < right) {
            quickSortFilesByLastModified(files, start, right);
        }
    }

    private int compareFilesByLastModified(File left, File right) {
        final long leftModified = left.lastModified();
        final long rightModified = right.lastModified();
        if (leftModified < rightModified) {
            return -1;
        }
        if (leftModified > rightModified) {
            return 1;
        }
        return left.getName().compareTo(right.getName());
    }

    private String safeMessage(Throwable throwable) {
        if (throwable == null || throwable.getMessage() == null) {
            return "";
        }
        return throwable.getMessage();
    }
}
