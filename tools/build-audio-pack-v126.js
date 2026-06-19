const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const workspaceRoot = path.resolve(__dirname, "..");
const DEFAULT_INPUT_ROOT = path.join(
  workspaceRoot,
  "newword",
  "mp3_resource_clean_by_initial",
  "word"
);
const DEFAULT_OUTPUT_DIR = path.join(
  workspaceRoot,
  "newword",
  "audio-pack-v1"
);
const OSS_HOST = "https://mrzai.oss-cn-shenzhen.aliyuncs.com";
const PACK_VERSION = "audio-pack-v1";

function sha1(value) {
  return crypto.createHash("sha1").update(value).digest("hex");
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const handle = fs.openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    while (true) {
      const bytesRead = fs.readSync(handle, buffer, 0, buffer.length, null);
      if (!bytesRead) {
        break;
      }
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(handle);
  }
  return hash.digest("hex");
}

function normalizeRelPath(value) {
  return String(value || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .toLowerCase();
}

function normalizeOssPathFromRelative(relativePath) {
  const rel = normalizeRelPath(relativePath);
  const parts = rel.split("/");
  const filename = parts[parts.length - 1] || "";

  if (
    parts.length === 3 &&
    ["oss_upload_part1_10000", "oss_upload_part2_875"].includes(parts[0]) &&
    filename
  ) {
    return `${OSS_HOST}/word/${parts[0]}/${filename}`;
  }

  if (
    parts.length === 3 &&
    parts[0] === "gate_b_missing_audio" &&
    ["us", "uk"].includes(parts[1]) &&
    filename
  ) {
    return `${OSS_HOST}/word/gate_b_missing_audio/${parts[1]}/${filename}`;
  }

  if (
    parts.length === 4 &&
    parts[0] === "words-us" &&
    ["oss_upload_us_part1_10000", "oss_upload_us_part2_219"].includes(parts[1]) &&
    filename
  ) {
    return `${OSS_HOST}/words-us/${parts[1]}/${filename}`;
  }

  if (parts.length === 3 && parts[0] === "lytc" && /^lytc[a-z0-9]+\.mp3$/.test(filename)) {
    return `${OSS_HOST}/${filename}`;
  }

  throw new Error(`Unsupported audio relative path: ${relativePath}`);
}

function legacyLocalPathFromRelative(relativePath) {
  return `/sdcard/word/${normalizeRelPath(relativePath)}`;
}

function collectMp3Files(rootDir) {
  const result = [];
  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && /\.mp3$/i.test(entry.name)) {
        result.push(fullPath);
      }
    }
  }
  walk(rootDir);
  return result.sort((a, b) => a.localeCompare(b));
}

function parseArgs(argv) {
  const args = {
    inputRoot: DEFAULT_INPUT_ROOT,
    outputDir: DEFAULT_OUTPUT_DIR,
    force: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--input") {
      args.inputRoot = path.resolve(argv[++index]);
    } else if (arg === "--output") {
      args.outputDir = path.resolve(argv[++index]);
    } else if (arg === "--force") {
      args.force = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function writeText(filePath, value) {
  fs.writeFileSync(filePath, value, "utf8");
}

function removeDirIfExists(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function buildAudioPack(options = {}) {
  const inputRoot = path.resolve(options.inputRoot || DEFAULT_INPUT_ROOT);
  const outputDir = path.resolve(options.outputDir || DEFAULT_OUTPUT_DIR);
  const force = !!options.force;

  if (!fs.existsSync(inputRoot)) {
    throw new Error(`Input audio root not found: ${inputRoot}`);
  }
  if (fs.existsSync(outputDir)) {
    if (!force) {
      throw new Error(`Output directory already exists: ${outputDir}. Use --force to replace it.`);
    }
    removeDirIfExists(outputDir);
  }

  const parentDir = path.dirname(outputDir);
  fs.mkdirSync(parentDir, { recursive: true });
  const stagingDir = path.join(parentDir, `${path.basename(outputDir)}.staging-${process.pid}`);
  removeDirIfExists(stagingDir);
  fs.mkdirSync(stagingDir, { recursive: true });

  const packPath = path.join(stagingDir, "word-audio-v1.pack");
  const indexPath = path.join(stagingDir, "audio-index-v1.tsv");
  const readyPath = path.join(stagingDir, "audio-ready-v1.json");
  const reportPath = path.join(stagingDir, "audio-pack-build-report.json");
  const duplicatesPath = path.join(stagingDir, "audio-pack-duplicates.csv");
  const errorsPath = path.join(stagingDir, "audio-pack-errors.csv");

  const files = collectMp3Files(inputRoot);
  const entries = [];
  const duplicateRows = [];
  const errorRows = [];
  const seenContentIds = new Map();
  const packHash = crypto.createHash("sha256");
  let offset = 0;
  const packFd = fs.openSync(packPath, "w");

  try {
    for (const filePath of files) {
      const relativePath = normalizeRelPath(path.relative(inputRoot, filePath));
      let normalizedUrl = "";
      let contentId = "";
      try {
        normalizedUrl = normalizeOssPathFromRelative(relativePath);
        contentId = sha1(normalizedUrl);
      } catch (error) {
        errorRows.push({ relativePath, error: error.message });
        continue;
      }

      const data = fs.readFileSync(filePath);
      const length = data.length;
      const fileSha1 = sha1(data);
      fs.writeSync(packFd, data, 0, length, offset);
      packHash.update(data);

      const entry = {
        contentId,
        offset,
        length,
        sha1: fileSha1,
        relativePath,
        legacyLocalPath: legacyLocalPathFromRelative(relativePath),
        normalizedUrl
      };

      if (seenContentIds.has(contentId)) {
        duplicateRows.push({
          contentId,
          firstRelativePath: seenContentIds.get(contentId).relativePath,
          duplicateRelativePath: relativePath,
          normalizedUrl
        });
      } else {
        seenContentIds.set(contentId, entry);
      }

      entries.push(entry);
      offset += length;
    }
  } finally {
    fs.closeSync(packFd);
  }

  if (errorRows.length) {
    writeText(
      errorsPath,
      "relativePath,error\n" +
        errorRows.map((row) => `${row.relativePath},${JSON.stringify(row.error)}`).join("\n") +
        "\n"
    );
    throw new Error(`Unsupported audio paths found: ${errorRows.length}. See ${errorsPath}`);
  }

  if (duplicateRows.length) {
    writeText(
      duplicatesPath,
      "contentId,firstRelativePath,duplicateRelativePath,normalizedUrl\n" +
        duplicateRows
          .map((row) =>
            [row.contentId, row.firstRelativePath, row.duplicateRelativePath, row.normalizedUrl]
              .map((value) => JSON.stringify(value))
              .join(",")
          )
          .join("\n") +
        "\n"
    );
    throw new Error(`Duplicate contentId values found: ${duplicateRows.length}. See ${duplicatesPath}`);
  }

  const indexHeader =
    "contentId\toffset\tlength\tsha1\trelativePath\tlegacyLocalPath\tnormalizedUrl\n";
  const indexBody = entries
    .map((entry) =>
      [
        entry.contentId,
        String(entry.offset),
        String(entry.length),
        entry.sha1,
        entry.relativePath,
        entry.legacyLocalPath,
        entry.normalizedUrl
      ].join("\t")
    )
    .join("\n");
  writeText(indexPath, indexHeader + indexBody + "\n");

  const packBytes = fs.statSync(packPath).size;
  if (packBytes !== offset) {
    throw new Error(`Pack size mismatch: stat=${packBytes}, offset=${offset}`);
  }

  const indexSha256 = sha256File(indexPath);
  const ready = {
    version: PACK_VERSION,
    packFile: "word-audio-v1.pack",
    indexFile: "audio-index-v1.tsv",
    entryCount: entries.length,
    packBytes,
    packSha256: packHash.digest("hex"),
    indexSha256,
    sourceRoot: inputRoot,
    createdAt: new Date().toISOString(),
    status: "ready"
  };
  writeText(readyPath, JSON.stringify(ready, null, 2) + "\n");
  writeText(path.join(stagingDir, ".nomedia"), "");
  writeText(
    reportPath,
    JSON.stringify(
      {
        inputRoot,
        outputDir,
        scannedMp3Files: files.length,
        packedEntries: entries.length,
        packBytes,
        indexSha256,
        duplicateCount: duplicateRows.length,
        errorCount: errorRows.length
      },
      null,
      2
    ) + "\n"
  );

  fs.renameSync(stagingDir, outputDir);
  return {
    inputRoot,
    outputDir,
    packPath: path.join(outputDir, "word-audio-v1.pack"),
    indexPath: path.join(outputDir, "audio-index-v1.tsv"),
    readyPath: path.join(outputDir, "audio-ready-v1.json"),
    entryCount: entries.length,
    packBytes
  };
}

if (require.main === module) {
  try {
    const result = buildAudioPack(parseArgs(process.argv.slice(2)));
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error && error.stack ? error.stack : String(error));
    process.exit(1);
  }
}

module.exports = {
  buildAudioPack,
  collectMp3Files,
  legacyLocalPathFromRelative,
  normalizeOssPathFromRelative,
  normalizeRelPath,
  parseArgs,
  sha1,
  sha256File
};
