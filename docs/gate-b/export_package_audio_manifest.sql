/*
Gate B package audio enumeration SQL template.

Usage:
1. Replace :student_package_id with the selected package id from the app flow.
2. Adjust table names if backend schema differs.
3. Export results as CSV for manual confirmation and preload manifest generation.

Known evidence:
- App stores selected package as curPacket.studentPackageId.
- App calls /StudentPackageWord/getList with studentPackageId.
- Audio source table documented as study_words(package_id, word, phonetic_alphabet, chinese, EN_url, US_url, youdao_link, f_id).

Important:
- This template may need table-name adjustment because the local repo does not include a DB schema dump.
- Do not use this as a destructive migration. It is read-only.
*/

/* 1. Package word list: adjust table name/columns to backend reality. */
SELECT
  spw.student_package_id,
  sp.package_name,
  spw.id AS student_package_word_id,
  spw.word_id,
  spw.word AS package_word,
  LOWER(TRIM(spw.word)) AS word_key,
  spw.chinese AS package_chinese,
  spw.sort AS word_order
FROM student_package_words spw
LEFT JOIN student_packages sp
  ON sp.id = spw.student_package_id
WHERE spw.student_package_id = :student_package_id
  AND IFNULL(spw.deleted, 0) = 0
ORDER BY spw.sort, spw.id;

/* 2. Audio candidates from study_words for a selected package. */
SELECT
  LOWER(TRIM(sw.word)) AS word_key,
  sw.id AS study_word_id,
  sw.package_id,
  sw.word,
  sw.chinese,
  sw.phonetic_alphabet,
  sw.EN_url,
  sw.US_url,
  sw.youdao_link,
  sw.f_id,
  sw.update_time,
  sw.deleted,
  CASE
    WHEN (sw.EN_url LIKE 'http://mrzai.oss-%' OR sw.EN_url LIKE 'https://mrzai.oss-%'
       OR sw.US_url LIKE 'http://mrzai.oss-%' OR sw.US_url LIKE 'https://mrzai.oss-%') THEN 'oss_full_url'
    WHEN (sw.EN_url LIKE 'word/%' OR sw.EN_url LIKE 'words-us/%' OR sw.EN_url LIKE 'word-us/%' OR sw.EN_url LIKE 'word_us/%'
       OR sw.US_url LIKE 'word/%' OR sw.US_url LIKE 'words-us/%' OR sw.US_url LIKE 'word-us/%' OR sw.US_url LIKE 'word_us/%') THEN 'oss_relative_path'
    WHEN (sw.EN_url LIKE 'http%' OR sw.US_url LIKE 'http%') THEN 'non_oss_http'
    WHEN ((sw.EN_url IS NULL OR TRIM(sw.EN_url) = '') AND (sw.US_url IS NULL OR TRIM(sw.US_url) = '')) THEN 'missing'
    ELSE 'unknown'
  END AS audio_status
FROM study_words sw
WHERE IFNULL(sw.deleted, 0) = 0
  AND LOWER(TRIM(sw.word)) IN (
    SELECT LOWER(TRIM(spw.word))
    FROM student_package_words spw
    WHERE spw.student_package_id = :student_package_id
      AND IFNULL(spw.deleted, 0) = 0
  )
ORDER BY LOWER(TRIM(sw.word)), sw.package_id, sw.update_time DESC, sw.id DESC;

/* 3. Final manifest candidate.
   If backend table names differ, keep the output columns but adjust FROM/JOIN sources.
*/
SELECT
  spw.student_package_id,
  sp.package_name,
  COUNT(*) OVER (PARTITION BY spw.student_package_id) AS package_word_count,
  spw.sort AS word_order,
  spw.word,
  LOWER(TRIM(spw.word)) AS word_key,
  COALESCE(spw.chinese, sw.chinese) AS chinese,
  sw.EN_url AS en_url,
  sw.US_url AS us_url,
  CASE
    WHEN sw.US_url LIKE 'http%' THEN sw.US_url
    WHEN sw.US_url IS NOT NULL AND TRIM(sw.US_url) <> '' THEN CONCAT('http://mrzai.oss-cn-shenzhen.aliyuncs.com/', sw.US_url)
    WHEN sw.EN_url LIKE 'http%' THEN sw.EN_url
    WHEN sw.EN_url IS NOT NULL AND TRIM(sw.EN_url) <> '' THEN CONCAT('http://mrzai.oss-cn-shenzhen.aliyuncs.com/', sw.EN_url)
    ELSE NULL
  END AS selected_audio_url,
  CASE
    WHEN sw.id IS NULL THEN 'missing_study_words'
    WHEN (sw.US_url IS NULL OR TRIM(sw.US_url) = '') AND (sw.EN_url IS NULL OR TRIM(sw.EN_url) = '') THEN 'missing_audio_url'
    WHEN sw.US_url LIKE 'http://mrzai.oss-%' OR sw.US_url LIKE 'https://mrzai.oss-%'
      OR sw.EN_url LIKE 'http://mrzai.oss-%' OR sw.EN_url LIKE 'https://mrzai.oss-%' THEN 'ok'
    WHEN sw.US_url LIKE 'word/%' OR sw.US_url LIKE 'words-us/%' OR sw.US_url LIKE 'word-us/%' OR sw.US_url LIKE 'word_us/%'
      OR sw.EN_url LIKE 'word/%' OR sw.EN_url LIKE 'words-us/%' OR sw.EN_url LIKE 'word-us/%' OR sw.EN_url LIKE 'word_us/%' THEN 'relative_path'
    WHEN sw.US_url LIKE 'http%' OR sw.EN_url LIKE 'http%' THEN 'non_oss'
    ELSE 'unknown'
  END AS audio_status
FROM student_package_words spw
LEFT JOIN student_packages sp
  ON sp.id = spw.student_package_id
LEFT JOIN study_words sw
  ON LOWER(TRIM(sw.word)) = LOWER(TRIM(spw.word))
 AND IFNULL(sw.deleted, 0) = 0
WHERE spw.student_package_id = :student_package_id
  AND IFNULL(spw.deleted, 0) = 0
ORDER BY spw.sort, spw.id, sw.update_time DESC, sw.id DESC;
