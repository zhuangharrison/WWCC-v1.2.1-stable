SELECT
  id,
  word,
  EN_url,
  US_url,
  update_time,
  deleted
FROM study_words
WHERE IFNULL(deleted,0)=0
  AND LOWER(TRIM(word)) IN ('english','t-shirt')
ORDER BY LOWER(TRIM(word)), update_time DESC, id;

SELECT
  LOWER(TRIM(word)) AS word_key,
  COUNT(*) AS row_count,
  SUM(CASE WHEN EN_url LIKE 'http%' THEN 1 ELSE 0 END) AS en_full_http_rows,
  SUM(CASE WHEN EN_url LIKE 'word/%' OR EN_url LIKE 'words-us/%' OR EN_url LIKE 'word-us/%' OR EN_url LIKE 'word_us/%' THEN 1 ELSE 0 END) AS en_relative_rows,
  SUM(CASE WHEN US_url LIKE 'http%' THEN 1 ELSE 0 END) AS us_full_http_rows,
  SUM(CASE WHEN US_url LIKE 'word/%' OR US_url LIKE 'words-us/%' OR US_url LIKE 'word-us/%' OR US_url LIKE 'word_us/%' THEN 1 ELSE 0 END) AS us_relative_rows,
  SUM(CASE WHEN US_url IS NULL OR TRIM(US_url) = '' THEN 1 ELSE 0 END) AS us_empty_rows
FROM study_words
WHERE IFNULL(deleted,0)=0
  AND LOWER(TRIM(word)) IN ('english','t-shirt')
GROUP BY LOWER(TRIM(word))
ORDER BY word_key;
