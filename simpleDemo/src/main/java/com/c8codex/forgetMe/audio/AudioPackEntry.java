package com.c8codex.forgetMe.audio;

final class AudioPackEntry {
    final String contentId;
    final long offset;
    final long length;
    final String sha1;
    final String relativePath;
    final String legacyLocalPath;
    final String normalizedUrl;

    AudioPackEntry(
            String contentId,
            long offset,
            long length,
            String sha1,
            String relativePath,
            String legacyLocalPath,
            String normalizedUrl
    ) {
        this.contentId = contentId;
        this.offset = offset;
        this.length = length;
        this.sha1 = sha1;
        this.relativePath = relativePath;
        this.legacyLocalPath = legacyLocalPath;
        this.normalizedUrl = normalizedUrl;
    }
}
